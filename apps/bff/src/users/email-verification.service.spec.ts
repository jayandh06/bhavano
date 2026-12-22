import { EmailVerificationService } from './email-verification.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { EmailProvider } from '../notifications/providers/email.provider';
import type { AccountMergeService } from './account-merge.service';
import { bounceReason, SPAM_COMPLAINT } from '../notifications/email-bounces';

describe('EmailVerificationService.requestCode', () => {
  function setup(sendResult = true, blockReason?: string) {
    const create = jest.fn().mockResolvedValue({});
    const send = jest.fn().mockResolvedValue(sendResult);
    const findUnique = jest.fn().mockResolvedValue(blockReason ? { reason: blockReason } : null);
    const prisma = { emailChallenge: { create }, suppressionEntry: { findUnique } } as unknown as PrismaService;
    const email = { send } as unknown as EmailProvider;
    const service = new EmailVerificationService(prisma, email, {} as AccountMergeService);
    return { service, send, create, findUnique };
  }

  it('sends the branded HTML email with the same code in HTML and plain text', async () => {
    const { service, send } = setup();
    await service.requestCode('u1', 'a@example.com');

    const [to, subject, text, opts] = send.mock.calls[0] as [string, string, string, { html: string }];
    expect(to).toBe('a@example.com');
    expect(subject).toBe('Verify your email for Bhavano');
    const code = /verification code is (\d{6})/.exec(text)?.[1];
    expect(code).toBeDefined();
    expect(opts.html).toContain(code as string);
    expect(opts.html).toContain('Verify your email');
    expect(opts.html).toContain('Courier New');
    expect(text).toContain('valid for 10 minutes');
  });

  it('says so when a spam complaint means the code could never arrive', async () => {
    const { service, send, create, findUnique } = setup(true, bounceReason({ kind: 'permanent', code: SPAM_COMPLAINT }));
    await expect(service.requestCode('u1', 'A@example.com')).rejects.toThrow(/can't send email to this address/);
    expect(findUnique.mock.calls[0][0].where).toEqual({ value: 'a@example.com' });
    expect(create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('still sends a code to an address that merely bounced, or opted out of outreach', async () => {
    for (const reason of [bounceReason({ kind: 'permanent', code: '550 5.1.1' }), 'opted out']) {
      const { service, send } = setup(true, reason);
      await service.requestCode('u1', 'a@example.com');
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it('still surfaces a failed send to the caller', async () => {
    const { service } = setup(false);
    await expect(service.requestCode('u1', 'a@example.com')).rejects.toThrow(/Couldn't send the verification email/);
  });
});
