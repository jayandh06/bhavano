import { GoogleAdsConversionProvider, POST_AD_SUCCESS_CONVERSION_ACTION_ID } from './google-ads-conversion.provider';

describe('GoogleAdsConversionProvider.uploadClickConversion — says whether Google accepted it', () => {
  function make(token: string | null = 'token') {
    const provider = new GoogleAdsConversionProvider(
      { get: () => undefined } as never,
      { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } as never,
    );
    Object.assign(provider, { client: { getAccessToken: jest.fn().mockResolvedValue({ token }) } });
    return provider;
  }
  const input = {
    gclid: 'g1',
    conversionActionId: POST_AD_SUCCESS_CONVERSION_ACTION_ID,
    transactionId: 'listing-l1',
    eventTimestamp: new Date('2026-12-26T06:00:00Z'),
  };
  let fetchSpy: jest.SpyInstance;
  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchSpy.mockRestore());

  it('is true only when the request is accepted', async () => {
    fetchSpy.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    expect(await make().uploadClickConversion(input)).toBe(true);
    fetchSpy.mockResolvedValueOnce(new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 503 }));
    expect(await make().uploadClickConversion(input)).toBe(false);
    fetchSpy.mockRejectedValueOnce(new Error('network down'));
    expect(await make().uploadClickConversion(input)).toBe(false);
  });

  it('is false, with no request, without a token or anything to match on', async () => {
    expect(await make(null).uploadClickConversion(input)).toBe(false);
    expect(await make().uploadClickConversion({ ...input, gclid: undefined })).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
