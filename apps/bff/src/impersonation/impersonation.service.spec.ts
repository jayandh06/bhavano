import * as jwt from 'jsonwebtoken';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import type { PrismaService } from '../prisma/prisma.service';
import { hashHandoffCode, ImpersonationService } from './impersonation.service';

// "View as user" — see docs/plans/admin-view-as-user.md.
const SECRET = 'test-secret';
const config = { get: jest.fn().mockReturnValue(SECRET) } as unknown as ConfigService;
const logger = { info: jest.fn(), warn: jest.fn() } as unknown as PinoLogger;

const targetUser = { id: 'target1', role: 'user', deletedAt: null, mergedIntoUserId: null, name: 'Asha', phone: null, email: null };

function makePrisma() {
  return {
    user: { findUnique: jest.fn() },
    impersonationSession: {
      create: jest.fn().mockResolvedValue({ id: 'sess1' }),
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn(),
    },
  };
}

function makeService(prisma = makePrisma()) {
  return { prisma, service: new ImpersonationService(prisma as unknown as PrismaService, config, logger) };
}

describe('ImpersonationService.start', () => {
  it('stores only a hash of the code and returns the code once', async () => {
    const { prisma, service } = makeService();
    prisma.user.findUnique.mockResolvedValue(targetUser);
    const result = await service.start('admin1', 'target1', '  ticket 42  ', 'web');
    const data = prisma.impersonationSession.create.mock.calls[0][0].data;
    expect(data.handoffCodeHash).toBe(hashHandoffCode(result.code));
    expect(data.handoffCodeHash).not.toBe(result.code);
    expect(data.reason).toBe('ticket 42');
    expect(new Date(result.codeExpiresAt).getTime() - Date.now()).toBeLessThanOrEqual(2 * 60_000);
  });

  it('refuses staff, deleted and merged accounts', async () => {
    const { prisma, service } = makeService();
    prisma.user.findUnique.mockResolvedValueOnce({ ...targetUser, role: 'admin' });
    await expect(service.start('admin1', 'target1', 'reason', 'web')).rejects.toThrow(ForbiddenException);
    prisma.user.findUnique.mockResolvedValueOnce({ ...targetUser, deletedAt: new Date() });
    await expect(service.start('admin1', 'target1', 'reason', 'web')).rejects.toThrow(BadRequestException);
    prisma.user.findUnique.mockResolvedValueOnce({ ...targetUser, mergedIntoUserId: 'other' });
    await expect(service.start('admin1', 'target1', 'reason', 'web')).rejects.toThrow(BadRequestException);
    expect(prisma.impersonationSession.create).not.toHaveBeenCalled();
  });
});

describe('ImpersonationService.exchange', () => {
  const session = (over: Record<string, unknown> = {}) => ({
    id: 'sess1',
    adminId: 'admin1',
    targetUserId: 'target1',
    platform: 'web',
    endedAt: null,
    handoffExpiresAt: new Date(Date.now() + 60_000),
    targetUser,
    admin: { name: 'Staff One', email: null },
    ...over,
  });

  it('issues a one-hour user token carrying imp and sid, and burns the code', async () => {
    const { prisma, service } = makeService();
    prisma.impersonationSession.findUnique.mockResolvedValue(session());
    const result = await service.exchange('the-code');
    const payload = jwt.verify(result.accessToken, SECRET) as Record<string, unknown> & { exp: number; iat: number };
    expect(payload).toMatchObject({ sub: 'target1', role: 'user', imp: 'admin1', sid: 'sess1' });
    expect(payload.exp - payload.iat).toBe(3600);
    expect(prisma.impersonationSession.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'sess1', handoffCodeHash: hashHandoffCode('the-code') },
      data: { handoffCodeHash: null },
    });
    expect(result.adminName).toBe('Staff One');
  });

  it('refuses an unknown, expired or ended code', async () => {
    const { prisma, service } = makeService();
    prisma.impersonationSession.findUnique.mockResolvedValueOnce(null);
    await expect(service.exchange('x')).rejects.toThrow(UnauthorizedException);
    prisma.impersonationSession.findUnique.mockResolvedValueOnce(session({ handoffExpiresAt: new Date(Date.now() - 1) }));
    await expect(service.exchange('x')).rejects.toThrow(UnauthorizedException);
    prisma.impersonationSession.findUnique.mockResolvedValueOnce(session({ endedAt: new Date() }));
    await expect(service.exchange('x')).rejects.toThrow(UnauthorizedException);
  });

  it('loses a race for the same code', async () => {
    const { prisma, service } = makeService();
    prisma.impersonationSession.findUnique.mockResolvedValue(session());
    prisma.impersonationSession.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.exchange('x')).rejects.toThrow(UnauthorizedException);
  });
});

describe('ImpersonationService.isActive / end', () => {
  it('is active only while started, not ended and not expired, and End applies at once', async () => {
    const { prisma, service } = makeService();
    prisma.impersonationSession.findUnique.mockResolvedValue({ endedAt: null, expiresAt: new Date(Date.now() + 60_000) });
    await expect(service.isActive('sess1')).resolves.toBe(true);
    await service.end('sess1', 'viewer');
    await expect(service.isActive('sess1')).resolves.toBe(false);
  });

  it('is not active once expired', async () => {
    const { prisma, service } = makeService();
    prisma.impersonationSession.findUnique.mockResolvedValue({ endedAt: null, expiresAt: new Date(Date.now() - 1) });
    await expect(service.isActive('sess2')).resolves.toBe(false);
  });
});
