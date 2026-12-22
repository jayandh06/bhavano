import {
  NEW_REGISTRATION_CONVERSION_ACTION_ID,
  POST_AD_SUCCESS_CONVERSION_ACTION_ID,
  PLATFORM_FEE_CONVERSION_ACTION_ID,
  PURCHASE_CONVERSION_ACTION_IDS,
  SEEKER_CONTACT_UNLOCK_CONVERSION_ACTION_ID,
} from './google-ads-conversion.provider';

const everyAction = [
  NEW_REGISTRATION_CONVERSION_ACTION_ID,
  POST_AD_SUCCESS_CONVERSION_ACTION_ID,
  SEEKER_CONTACT_UNLOCK_CONVERSION_ACTION_ID,
  ...Object.values(PURCHASE_CONVERSION_ACTION_IDS),
  PLATFORM_FEE_CONVERSION_ACTION_ID,
];

function load(market: string | undefined): typeof import('./ads-destination') {
  const before = process.env.MARKET;
  if (market) process.env.MARKET = market;
  else delete process.env.MARKET;
  let loaded!: typeof import('./ads-destination');
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('./ads-destination') as typeof import('./ads-destination');
  });
  if (before === undefined) delete process.env.MARKET;
  else process.env.MARKET = before;
  return loaded;
}

describe('where ad conversions are reported', () => {
  const none = () => undefined;

  it("keeps India on its own account and ids, whatever the settings say", () => {
    const { adsDestination } = load(undefined);
    for (const id of everyAction) {
      expect(adsDestination(id, () => '999')).toEqual({ customerId: '4214066478', conversionActionId: id });
    }
  });

  it('sends nothing from the US until its account and action are set', () => {
    const { adsDestination } = load('us');
    for (const id of everyAction) expect(adsDestination(id, none)).toBeNull();
    const accountOnly = (name: string) => (name === 'GOOGLE_ADS_CUSTOMER_ID' ? '123-456-7890' : undefined);
    expect(adsDestination(NEW_REGISTRATION_CONVERSION_ACTION_ID, accountOnly)).toBeNull();
  });

  it("uses the US account's own id for every conversion", () => {
    const { adsDestination } = load('us');
    const setting = (name: string) => (name === 'GOOGLE_ADS_CUSTOMER_ID' ? '123-456-7890' : `id-of-${name}`);
    for (const id of everyAction) {
      const destination = adsDestination(id, setting);
      expect(destination?.customerId).toBe('1234567890');
      expect(destination?.conversionActionId).toMatch(/^id-of-GOOGLE_ADS_.+_ACTION_ID$/);
    }
  });

  it("writes phone numbers in the market's own format", () => {
    expect(load(undefined).adsPhone('9876543210')).toBe('+919876543210');
    expect(load('us').adsPhone('2125550123')).toBe('+12125550123');
    expect(load('us').adsPhone('12125550123')).toBe('+12125550123');
    expect(load('us').adsPhone('12345')).toBeNull();
  });
});
