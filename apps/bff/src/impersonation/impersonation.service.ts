import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import type {
  ImpersonationExchangeResponse,
  ImpersonationPlatform,
  ImpersonationSessionDto,
  StartImpersonationResponse,
} from '@bhavano/types';
import { PrismaService } from '../prisma/prisma.service';
import { toAuthUser } from '../auth/auth-user';

/** How long the one-time handoff code can be used. Long enough to click or scan, short enough
 * that a code left in a browser tab or a screenshot is useless. */
export const HANDOFF_CODE_TTL_MS = 2 * 60_000;
/** How long a viewing session lasts. It is never renewed. */
export const IMPERSONATION_TTL_MS = 60 * 60_000;
/** How long the guards trust an "is this session still on?" answer. "End" on this server clears
 * the entry at once; the cache only spares a DB read per request in between. */
const ACTIVE_CACHE_MS = 15_000;

/** What a viewing token carries beyond `sub` and `role`. */
export interface ImpersonationClaims {
  /** The staff member's user id. */
  imp: string;
  /** The ImpersonationSession id. */
  sid: string;
}

export function hashHandoffCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/**
 * "View as user": staff open the web site or app as a user, read-only, for at most an hour.
 * The read-only rule itself lives in the auth guards; this owns the session rows, the handoff
 * code and the token. See docs/plans/admin-view-as-user.md.
 */
@Injectable()
export class ImpersonationService {
  private readonly activeCache = new Map<string, { active: boolean; until: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @InjectPinoLogger(ImpersonationService.name) private readonly logger: PinoLogger,
  ) {}

  async start(
    adminId: string,
    targetUserId: string,
    reason: string,
    platform: ImpersonationPlatform,
  ): Promise<StartImpersonationResponse> {
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, deletedAt: true, mergedIntoUserId: true },
    });
    if (!target) throw new NotFoundException('User not found');
    if (target.role === 'admin') throw new ForbiddenException('Staff accounts cannot be viewed as a user');
    if (target.deletedAt) throw new BadRequestException('This account is deleted');
    if (target.mergedIntoUserId) {
      throw new BadRequestException(`This account was merged into ${target.mergedIntoUserId}; view that one instead`);
    }

    const code = randomBytes(24).toString('base64url');
    const codeExpiresAt = new Date(Date.now() + HANDOFF_CODE_TTL_MS);
    const session = await this.prisma.impersonationSession.create({
      data: {
        adminId,
        targetUserId,
        reason: reason.trim(),
        platform,
        handoffCodeHash: hashHandoffCode(code),
        handoffExpiresAt: codeExpiresAt,
      },
    });
    this.logger.info(
      { event: 'impersonation_created', adminId, targetUserId, sid: session.id, platform },
      'Staff created a view-as-user code',
    );
    return { sessionId: session.id, code, codeExpiresAt: codeExpiresAt.toISOString() };
  }

  /** Swaps the one-time code for the viewing token. The code is cleared in the same statement
   * that checks it, so two racing exchanges cannot both succeed. */
  async exchange(code: string): Promise<ImpersonationExchangeResponse> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + IMPERSONATION_TTL_MS);
    const codeHash = hashHandoffCode(code);
    const session = await this.prisma.impersonationSession.findUnique({
      where: { handoffCodeHash: codeHash },
      include: { targetUser: true, admin: { select: { name: true, email: true } } },
    });
    const expired = new UnauthorizedException('This link has expired or was already used');
    if (!session || session.endedAt || session.handoffExpiresAt <= now) throw expired;
    const claimed = await this.prisma.impersonationSession.updateMany({
      where: { id: session.id, handoffCodeHash: codeHash },
      data: { handoffCodeHash: null, startedAt: now, expiresAt },
    });
    if (claimed.count !== 1) throw expired;
    // Checked again here, not only at start: the account may have changed in the two minutes since.
    if (session.targetUser.deletedAt || session.targetUser.role === 'admin') {
      await this.end(session.id, 'admin');
      throw new UnauthorizedException('This account can no longer be viewed');
    }

    const claims: ImpersonationClaims = { imp: session.adminId, sid: session.id };
    const accessToken = jwt.sign(
      { sub: session.targetUserId, role: 'user', ...claims },
      this.secret(),
      { expiresIn: Math.floor(IMPERSONATION_TTL_MS / 1000) },
    );
    this.logger.info(
      { event: 'impersonation_start', adminId: session.adminId, targetUserId: session.targetUserId, sid: session.id, platform: session.platform },
      'Staff started viewing as a user',
    );
    return {
      accessToken,
      user: toAuthUser(session.targetUser),
      sessionId: session.id,
      adminName: session.admin.name ?? session.admin.email ?? null,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /** Ends a session early. Idempotent: ending an ended or expired one changes nothing. */
  async end(sessionId: string, endedBy: 'viewer' | 'admin'): Promise<void> {
    const result = await this.prisma.impersonationSession.updateMany({
      where: { id: sessionId, endedAt: null },
      data: { endedAt: new Date(), endedBy, handoffCodeHash: null },
    });
    this.activeCache.set(sessionId, { active: false, until: Number.POSITIVE_INFINITY });
    if (result.count > 0) {
      this.logger.info({ event: 'impersonation_end', sid: sessionId, endedBy }, 'View-as-user session ended');
    }
  }

  /** Whether a viewing token's session is still on. The token's own expiry is checked by
   * jwt.verify; this adds "nobody pressed End". */
  async isActive(sessionId: string): Promise<boolean> {
    const cached = this.activeCache.get(sessionId);
    if (cached && cached.until > Date.now()) return cached.active;
    const row = await this.prisma.impersonationSession.findUnique({
      where: { id: sessionId },
      select: { endedAt: true, expiresAt: true },
    });
    const active = !!row && !row.endedAt && !!row.expiresAt && row.expiresAt > new Date();
    this.activeCache.set(sessionId, { active, until: active ? Date.now() + ACTIVE_CACHE_MS : Number.POSITIVE_INFINITY });
    if (this.activeCache.size > 1000) this.pruneCache();
    return active;
  }

  /** Every attempt to change something while viewing, so "did staff try to act as this user?"
   * has an answer even though the attempt was refused. */
  logDeniedWrite(sessionId: string, adminId: string, targetUserId: string, method: string, path: string): void {
    this.logger.warn(
      { event: 'impersonation_denied_write', sid: sessionId, adminId, targetUserId, method, path },
      'Write refused while viewing as a user',
    );
  }

  async listForUser(targetUserId: string): Promise<ImpersonationSessionDto[]> {
    const rows = await this.prisma.impersonationSession.findMany({
      where: { targetUserId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { admin: { select: { name: true, email: true } } },
    });
    const now = new Date();
    return rows.map((row) => ({
      id: row.id,
      adminId: row.adminId,
      adminName: row.admin.name ?? row.admin.email ?? null,
      reason: row.reason,
      platform: row.platform === 'app' ? 'app' : 'web',
      createdAt: row.createdAt.toISOString(),
      startedAt: row.startedAt?.toISOString() ?? null,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      endedAt: row.endedAt?.toISOString() ?? null,
      endedBy: row.endedBy,
      active: !!row.startedAt && !row.endedAt && !!row.expiresAt && row.expiresAt > now,
    }));
  }

  private pruneCache(): void {
    const now = Date.now();
    for (const [key, value] of this.activeCache) {
      if (value.until <= now || value.until === Number.POSITIVE_INFINITY) this.activeCache.delete(key);
    }
  }

  private secret(): string {
    return this.config.get<string>('AUTH_JWT_SECRET') ?? 'dev-only-change-me';
  }
}
