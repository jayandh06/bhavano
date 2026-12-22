import { pendingCheckoutPushCopy } from './push.service';

describe('pendingCheckoutPushCopy', () => {
  it('keeps the original 3h copy for stage 1', () => {
    expect(pendingCheckoutPushCopy('Nice flat', true, 1).title).toBe('Finish posting your ad');
    expect(pendingCheckoutPushCopy('Nice flat', false, 1).title).toBe('Complete payment to publish');
  });

  it('stage 2 says Featured is optional for a preview, and suggests other payment methods otherwise', () => {
    expect(pendingCheckoutPushCopy('Nice flat', true, 2).body).toContain('Featured is optional');
    expect(pendingCheckoutPushCopy('Nice flat', false, 2).body).toContain('UPI');
    const us = pendingCheckoutPushCopy('Nice flat', false, 2, null, 'us').body;
    expect(us).toContain('use a different card');
    expect(us).not.toContain('UPI');
  });

  it('stage 3 is the last reminder', () => {
    expect(pendingCheckoutPushCopy('Nice flat', true, 3).title).toBe('Last reminder');
  });
});
