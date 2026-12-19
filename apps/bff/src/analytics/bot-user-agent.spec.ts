import { isBotUserAgent } from '@bhavano/types/botUserAgent';

describe('isBotUserAgent', () => {
  it('flags our own Route 53 uptime checks', () => {
    expect(isBotUserAgent('Amazon-Route53-Health-Check-Service (ref dda21bb8; report http://amzn.to/1vsZADi)')).toBe(true);
  });

  it.each([
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  ])('leaves a real browser alone: %s', (userAgent) => {
    expect(isBotUserAgent(userAgent)).toBe(false);
  });
});
