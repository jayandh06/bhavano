import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { AdminService } from './admin.service';

type Row = { role: 'user' | 'admin'; phone: string | null; email: string | null } | null;

function makeService(row: Row, env: Record<string, string> = {}) {
  const prisma = {
    user: {
      findFirst: jest.fn().mockResolvedValue(row),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const config = { get: (key: string) => env[key] } as unknown as ConfigService;
  const none = {} as never;
  const service = new AdminService(prisma as never, none, none, none, none, none, none, none, none, none, none, none, none, none, none, config);
  return { prisma, service };
}

describe('AdminService.setUserRole (Make admin / Revoke admin)', () => {
  it('grants admin', async () => {
    const { prisma, service } = makeService({ role: 'user', phone: '+919800000000', email: null });
    await expect(service.setUserRole('u1', 'admin', 'a1')).resolves.toEqual({ role: 'admin' });
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { role: 'admin' } });
  });

  it('only looks at live, unmerged accounts', async () => {
    const { prisma, service } = makeService(null);
    await expect(service.setUserRole('u1', 'admin', 'a1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1', deletedAt: null, mergedIntoUserId: null } }),
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('refuses changing your own role', async () => {
    const { prisma, service } = makeService({ role: 'admin', phone: null, email: 'me@example.com' });
    await expect(service.setUserRole('a1', 'user', 'a1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('revokes admin for someone not on the allowlist', async () => {
    const { prisma, service } = makeService(
      { role: 'admin', phone: '+919800000000', email: 'x@example.com' },
      { ADMIN_EMAILS: 'other@example.com', ADMIN_PHONES: '+919811111111' },
    );
    await expect(service.setUserRole('u1', 'user', 'a1')).resolves.toEqual({ role: 'user' });
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { role: 'user' } });
  });

  it('refuses revoking someone the allowlist would promote again at their next login', async () => {
    const byEmail = makeService({ role: 'admin', phone: null, email: 'x@example.com' }, { ADMIN_EMAILS: 'a@example.com, x@example.com' });
    await expect(byEmail.service.setUserRole('u1', 'user', 'a1')).rejects.toBeInstanceOf(BadRequestException);
    const byPhone = makeService({ role: 'admin', phone: '+919800000000', email: null }, { ADMIN_PHONES: '+919800000000' });
    await expect(byPhone.service.setUserRole('u1', 'user', 'a1')).rejects.toBeInstanceOf(BadRequestException);
    expect(byEmail.prisma.user.update).not.toHaveBeenCalled();
    expect(byPhone.prisma.user.update).not.toHaveBeenCalled();
  });

  it('does nothing when the role is already the requested one', async () => {
    const { prisma, service } = makeService({ role: 'admin', phone: null, email: null });
    await expect(service.setUserRole('u1', 'admin', 'a1')).resolves.toEqual({ role: 'admin' });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
