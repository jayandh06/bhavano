import * as jwt from 'jsonwebtoken';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { IMPERSONATION_READ_ONLY_CODE } from '@bhavano/types';
import { AdminGuard, AuthGuard, OptionalAuthGuard } from './auth.guard';
import type { ImpersonationService } from '../../impersonation/impersonation.service';

// "View as user" — see docs/plans/admin-view-as-user.md.
const SECRET = 'test-secret';
const config = { get: jest.fn().mockReturnValue(SECRET) } as unknown as ConfigService;

function viewingToken(extra: Record<string, unknown> = {}): string {
  return `Bearer ${jwt.sign({ sub: 'target1', role: 'user', imp: 'admin1', sid: 'sess1', ...extra }, SECRET)}`;
}

function makeContext(authorization: string, method = 'GET') {
  const request: Record<string, unknown> = { headers: { authorization }, method, originalUrl: '/x' };
  const context = { switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
  return { context, request };
}

function impersonation(active: boolean) {
  return {
    isActive: jest.fn().mockResolvedValue(active),
    logDeniedWrite: jest.fn(),
  } as unknown as ImpersonationService & { logDeniedWrite: jest.Mock };
}

describe('AuthGuard with a viewing token', () => {
  it('lets reads through as the target user, marked as staff viewing', async () => {
    const { context, request } = makeContext(viewingToken());
    await expect(new AuthGuard(config, impersonation(true)).canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'target1', role: 'user', impersonatedBy: 'admin1', impersonationSessionId: 'sess1' });
  });

  it.each(['POST', 'PATCH', 'PUT', 'DELETE'])('refuses %s with the read-only code and logs it', async (method) => {
    const service = impersonation(true);
    const { context } = makeContext(viewingToken(), method);
    const result = new AuthGuard(config, service).canActivate(context);
    await expect(result).rejects.toThrow(ForbiddenException);
    await expect(result).rejects.toMatchObject({ response: { code: IMPERSONATION_READ_ONLY_CODE } });
    expect(service.logDeniedWrite).toHaveBeenCalledWith('sess1', 'admin1', 'target1', method, '/x');
  });

  it('refuses an ended session', async () => {
    const { context } = makeContext(viewingToken());
    await expect(new AuthGuard(config, impersonation(false)).canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('fails closed when it cannot check the session', async () => {
    const { context } = makeContext(viewingToken());
    await expect(new AuthGuard(config).canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('treats a viewing token claiming admin as a plain user', async () => {
    const { context, request } = makeContext(viewingToken({ role: 'admin' }));
    await new AuthGuard(config, impersonation(true)).canActivate(context);
    expect((request.user as { role: string }).role).toBe('user');
  });

  it('rejects a token with only one of the two viewing claims', () => {
    const { context } = makeContext(`Bearer ${jwt.sign({ sub: 'target1', imp: 'admin1' }, SECRET)}`);
    expect(() => new AuthGuard(config, impersonation(true)).canActivate(context)).toThrow(UnauthorizedException);
  });
});

describe('OptionalAuthGuard with a viewing token', () => {
  it('refuses writes rather than falling back to anonymous (so a view is not counted)', async () => {
    const { context } = makeContext(viewingToken(), 'POST');
    await expect(new OptionalAuthGuard(config, impersonation(true)).canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('serves an ended session anonymously on reads', async () => {
    const { context, request } = makeContext(viewingToken());
    await expect(new OptionalAuthGuard(config, impersonation(false)).canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });
});

describe('AdminGuard with a viewing token', () => {
  it('never admits one, even with an admin role claim', () => {
    const { context } = makeContext(viewingToken({ role: 'admin' }));
    expect(() => new AdminGuard(config).canActivate(context)).toThrow(ForbiddenException);
  });
});
