import type { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import type { WhatsappProvider } from './whatsapp.provider';

/** The US has no MSG91 account: its sign-in code goes straight to Meta with the approved `whatsapp_otp` template. */
type Module = typeof import('./msg91.provider');

function loadUs(): Module {
  const original = process.env.MARKET;
  process.env.MARKET = 'us';
  let loaded!: Module;
  try {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      loaded = require('./msg91.provider') as Module;
    });
  } finally {
    if (original === undefined) delete process.env.MARKET;
    else process.env.MARKET = original;
  }
  return loaded;
}

function make(env: Record<string, string | undefined>, meta?: Partial<WhatsappProvider>) {
  const { Msg91Provider } = loadUs();
  const config = { get: (key: string) => env[key] } as unknown as ConfigService;
  const callLogger = { info: jest.fn(), error: jest.fn() } as unknown as PinoLogger;
  return new Msg91Provider(config, callLogger, meta as WhatsappProvider);
}

describe('Msg91Provider.sendWhatsappOtp in the US', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends the code through Meta as the body variable and the copy-code button, and never calls MSG91', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    const sendTemplateComponents = jest.fn().mockResolvedValue({ ok: true, status: 200, responseText: '{}', messageId: 'wamid.X' });
    const provider = make({}, { configured: true, sendTemplateComponents } as never);

    await expect(provider.sendWhatsappOtp('2025550123', '654321')).resolves.toBe(true);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(sendTemplateComponents).toHaveBeenCalledWith('2025550123', 'whatsapp_otp', [
      { type: 'body', parameters: [{ type: 'text', text: '654321' }] },
      { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: '654321' }] },
    ]);
  });

  it('takes the template name from WHATSAPP_OTP_TEMPLATE_NAME', async () => {
    const sendTemplateComponents = jest.fn().mockResolvedValue({ ok: true, status: 200, responseText: '{}', messageId: 'wamid.X' });
    const provider = make({ WHATSAPP_OTP_TEMPLATE_NAME: ' us_login_code ' }, { configured: true, sendTemplateComponents } as never);
    await provider.sendWhatsappOtp('2025550123', '111111');
    expect(sendTemplateComponents.mock.calls[0][1]).toBe('us_login_code');
  });

  it('reports failure when Meta rejects the send', async () => {
    const sendTemplateComponents = jest.fn().mockResolvedValue({ ok: false, status: 400, responseText: '{"error":{}}', messageId: null });
    const provider = make({}, { configured: true, sendTemplateComponents } as never);
    await expect(provider.sendWhatsappOtp('2025550123', '111111')).resolves.toBe(false);
  });

  it('reports failure, sending nothing, when Meta is not configured', async () => {
    const sendTemplateComponents = jest.fn();
    const provider = make({}, { configured: false, sendTemplateComponents } as never);
    await expect(provider.sendWhatsappOtp('2025550123', '111111')).resolves.toBe(false);
    expect(sendTemplateComponents).not.toHaveBeenCalled();
    expect(provider.directWhatsappOtpReady).toBe(false);
  });

  it('is ready exactly when Meta is configured', () => {
    expect(make({}, { configured: true } as never).directWhatsappOtpReady).toBe(true);
  });
});
