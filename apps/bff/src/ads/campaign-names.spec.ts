import { AD_GROUP_NAMES, CAMPAIGN_NAMES, isMarketAdId, US_ACCOUNT_AD_IDS } from './campaign-names';

describe('campaign names', () => {
  it('names the US campaigns and ad groups', () => {
    expect(CAMPAIGN_NAMES['24588718248']).toBe('US-Owners-Post');
    expect(AD_GROUP_NAMES['202301902029']).toBe('New York Sell');
  });

  it('every US id has a name, and the markets never share one', () => {
    for (const id of US_ACCOUNT_AD_IDS) expect(CAMPAIGN_NAMES[id] ?? AD_GROUP_NAMES[id]).toBeDefined();
    expect(isMarketAdId('24588718248', 'us')).toBe(true);
    expect(isMarketAdId('24588718248', 'in')).toBe(false);
    expect(isMarketAdId('24196652086', 'in')).toBe(true); // Metro-Sell Property (India)
    expect(isMarketAdId('24196652086', 'us')).toBe(false);
  });
});
