import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { IMPERSONATION_READ_ONLY_CODE, type UserRole } from '@bhavano/types';
import { ImpersonationService } from '../../impersonation/impersonation.service';
import { PrismaService } from '../../prisma/prisma.service';

export interface RequestUser {
  id: string;
  role: UserRole;
  /** Set when staff are viewing as this user ("View as user"): the staff member's id. Every
   * request carrying it is read-only. See docs/plans/admin-view-as-user.md. */
  impersonatedBy?: string;
  /** The ImpersonationSession id, alongside `impersonatedBy`. */
  impersonationSessionId?: string;
}

interface GuardRequest {
  headers: Record<string, string | string[] | undefined>;
  method?: string;
  originalUrl?: string;
  url?: string;
  user?: RequestUser;
}

/** Reads and verifies the Bearer token. Exported for the one route that must accept a viewing
 * token for a write: ending the viewing session itself. */
export function extractUser(request: GuardRequest, secret: string): RequestUser | null {
  const header = request.headers.authorization;
  const value = Array.isArray(header) ? header[0] : header;
  if (!value?.startsWith('Bearer ')) return null;

  try {
    const payload = jwt.verify(value.slice('Bearer '.length), secret) as {
      sub: string;
      role?: UserRole;
      imp?: string;
      sid?: string;
    };
    if (payload.imp || payload.sid) {
      // A viewing token is always a plain user, whatever the claim says, and needs both claims.
      if (!payload.imp || !payload.sid) return null;
      return { id: payload.sub, role: 'user', impersonatedBy: payload.imp, impersonationSessionId: payload.sid };
    }
    return { id: payload.sub, role: payload.role ?? 'user' };
  } catch {
    return null;
  }
}

/** Reads only: anything else is refused while viewing as a user. Marking messages read, push-token
 * registration, refresh, checkout, posting, profile edits: all of them are POST/PATCH/DELETE. */
function isRead(request: GuardRequest): boolean {
  const method = (request.method ?? 'GET').toUpperCase();
  return method === 'GET' || method === 'HEAD';
}

/**
 * For a viewing token: refuses writes, and refuses (or, when `optional`, drops to anonymous) a
 * session that was ended or can't be checked. Plain tokens never reach this, so their path stays
 * synchronous and DB-free as before.
 */
async function admitImpersonation(
  request: GuardRequest,
  user: RequestUser,
  impersonation: ImpersonationService | undefined,
  optional: boolean,
): Promise<boolean> {
  const sid = user.impersonationSessionId!;
  // Fail closed: a guard built without the service (unit tests) can't check the session.
  const active = impersonation ? await impersonation.isActive(sid) : false;
  if (!active) {
    if (optional && isRead(request)) {
      request.user = undefined;
      return true;
    }
    throw new UnauthorizedException('Session ended');
  }
  if (!isRead(request)) {
    impersonation?.logDeniedWrite(sid, user.impersonatedBy!, user.id, request.method ?? '', request.originalUrl ?? request.url ?? '');
    throw new ForbiddenException({
      message: 'Read-only while viewing as a user',
      code: IMPERSONATION_READ_ONLY_CODE,
    });
  }
  request.user = user;
  return true;
}

function secretFrom(config: ConfigService): string {
  return config.get<string>('AUTH_JWT_SECRET') ?? 'dev-only-change-me';
}

/** Requires a valid Bearer JWT (issued by AuthService.issueSession) — throws otherwise. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    @Optional() private readonly impersonation?: ImpersonationService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const request = context.switchToHttp().getRequest<GuardRequest>();
    const user = extractUser(request, secretFrom(this.config));
    if (!user) throw new UnauthorizedException('Login required');
    if (user.impersonatedBy) return admitImpersonation(request, user, this.impersonation, false);
    request.user = user;
    return true;
  }
}

/** Same validation, but never blocks the request — leaves req.user undefined for
 * anonymous callers so routes can serve both logged-in and anonymous viewers. The one exception:
 * a viewing token is still refused for writes (an anonymous fallback would, say, count a view). */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    @Optional() private readonly impersonation?: ImpersonationService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const request = context.switchToHttp().getRequest<GuardRequest>();
    const user = extractUser(request, secretFrom(this.config));
    if (user?.impersonatedBy) return admitImpersonation(request, user, this.impersonation, true);
    request.user = user ?? undefined;
    return true;
  }
}

/** Requires a valid Bearer JWT AND role: 'admin'. The claim alone isn't enough: admin tokens live
 * 90 days, so the role is also re-read from the database on every request, which is what makes
 * "Revoke admin" on the user page take effect immediately (docs/plans/admin-grant-revoke-admin-role.md).
 * A viewing token never passes, even if its claims were somehow forged to say admin. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    /** Always injected in the app (PrismaModule is global); optional so unit tests can omit it. */
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const request = context.switchToHttp().getRequest<GuardRequest>();
    const user = extractUser(request, secretFrom(this.config));
    if (!user) throw new UnauthorizedException('Login required');
    if (user.role !== 'admin' || user.impersonatedBy)
      throw new ForbiddenException('Admin access required');
    if (!this.prisma) {
      request.user = user;
      return true;
    }
    return this.prisma.user
      .findUnique({ where: { id: user.id }, select: { role: true, deletedAt: true, mergedIntoUserId: true } })
      .then((row) => {
        if (!row || row.role !== 'admin' || row.deletedAt || row.mergedIntoUserId)
          throw new ForbiddenException('Admin access required');
        request.user = user;
        return true;
      });
  }
}
