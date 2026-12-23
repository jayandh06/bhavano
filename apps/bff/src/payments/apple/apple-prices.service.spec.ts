import { generateKeyPairSync } from 'node:crypto';
import { verify } from 'jsonwebtoken';
import { AppStoreConnectClient } from './app-store-connect.client';
import { ApplePricesService, nearestPoint } from './apple-prices.service';

const { privateKey, publicKey } = generateKeyPairSync('ec', {
  namedCurve: 'P-256',
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const ENV: Record<string, string> = {
  APP_STORE_CONNECT_KEY_ID: 'KEY1',
  APP_STORE_CONNECT_ISSUER_ID: 'issuer-1',
  APP_STORE_CONNECT_PRIVATE_KEY_BASE64: Buffer.from(privateKey).toString('base64'),
};
const PRODUCTS = [
  'listingfee.property',
  'listingfee.other',
  ...['property', 'other'].flatMap((t) => [7, 15, 30].flatMap((d) => [`boost.${t}.${d}d`, `publishfeature.${t}.${d}d`])),
];
const FEES = { property: 99, other: 99 };
const P = 'com.finfolia.bhavano.';

interface Price {
  territory: string;
  price: number;
  startDate?: string;
  endDate?: string;
}

/** Apple's API as its specification describes it: price point ids name the product, country and price. */
class FakeApple {
  base = 'IND';
  manual: Record<string, Price[]> = {};
  posts: any[] = [];
  auth: string[] = [];
  failPost: string | null = null;
  missing: string[] = [];

  constructor() {
    for (const name of PRODUCTS) this.manual[name] = [{ territory: 'IND', price: name.startsWith('listingfee') ? 49 : 199 }];
  }
  point = (iap: string, p: { territory: string; price: number }) => `${iap}|${p.territory}|${p.price}`;
  private priceList(iap: string, prices: Price[]) {
    return {
      data: prices.map((p, i) => ({
        type: 'inAppPurchasePrices',
        id: `${iap}-${i}`,
        attributes: { startDate: p.startDate ?? null, endDate: p.endDate ?? null },
        relationships: {
          territory: { data: { type: 'territories', id: p.territory } },
          inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: this.point(iap, p) } },
        },
      })),
      included: prices.map((p) => ({ type: 'inAppPurchasePricePoints', id: this.point(iap, p), attributes: { customerPrice: p.price.toFixed(2) } })),
    };
  }
  handle = async (input: any, init: any) => {
    this.auth.push(init.headers.authorization);
    const url = new URL(String(input));
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const path = url.pathname;
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      if (body.data.relationships.inAppPurchase.data.id === this.failPost) return json({ errors: [{ detail: 'Not allowed' }] }, 409);
      this.posts.push(body);
      return json({ data: {} }, 201);
    }
    if (path.endsWith('/inAppPurchasesV2')) {
      const all = PRODUCTS.filter((n) => !this.missing.includes(n)).map((n) => ({ type: 'inAppPurchases', id: n, attributes: { productId: P + n } }));
      // Two pages, so following the next page is covered.
      if (url.searchParams.get('cursor')) return json({ data: all.slice(5) });
      return json({ data: all.slice(0, 5), links: { next: `${url.origin}${path}?limit=200&cursor=2` } });
    }
    const iap = path.split('/')[3];
    if (path.endsWith('/baseTerritory')) return json({ data: { type: 'territories', id: this.base } });
    if (path.endsWith('/manualPrices')) return json(this.priceList(iap, this.manual[iap]));
    if (path.endsWith('/automaticPrices')) {
      const territory = url.searchParams.get('filter[territory]')!;
      return json(this.priceList(iap, [{ territory, price: territory === 'USA' ? 0.99 : 89 }]));
    }
    if (path.endsWith('/pricePoints')) {
      const territory = url.searchParams.get('filter[territory]')!;
      return json({
        data: [0, 49, 99, 100, 199, 249, 298, 299, 349].map((price) => ({
          type: 'inAppPurchasePricePoints',
          id: this.point(iap, { territory, price }),
          attributes: { customerPrice: price.toFixed(1) },
        })),
      });
    }
    if (path.endsWith('/inAppPurchaseAvailability')) return json({ data: { type: 'inAppPurchaseAvailabilities', id: iap } });
    if (path.endsWith('/availableTerritories')) return json({ data: [{ type: 'territories', id: 'IND' }] });
    return json({ errors: [{ title: `no ${path}` }] }, 404);
  };
}

function setup(env: Record<string, string> = ENV) {
  const apple = new FakeApple();
  jest.spyOn(globalThis, 'fetch').mockImplementation(apple.handle as any);
  const service = new ApplePricesService(new AppStoreConnectClient({ get: (k: string) => env[k] } as any));
  return { apple, service };
}
const sent = (post: any) =>
  post.included.map((p: any) => ({
    point: p.relationships.inAppPurchasePricePoint.data.id,
    startDate: p.attributes.startDate,
    endDate: p.attributes.endDate,
  }));

afterEach(() => jest.restoreAllMocks());

describe('nearestPoint', () => {
  const points = [0, 49, 99, 100, 199].map((price) => ({ id: String(price), price }));
  it.each([
    [99, 99],
    [75, 99],
    [74, 49],
    [1, 49],
    [5000, 199],
    [99.5, 99],
  ])('for %s takes %s', (wanted, expected) => expect(nearestPoint(points, wanted)?.price).toBe(expected));
  it('has nothing to offer without prices', () => expect(nearestPoint([], 99)).toBeNull());
});

describe('ApplePricesService', () => {
  it('does nothing at all without a key', async () => {
    const { service } = setup({});
    expect(await service.update(FEES)).toEqual({ configured: false, rows: [] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('compares all eight products and changes nothing', async () => {
    const { service, apple } = setup();
    const { rows } = await service.compare(FEES);
    expect(rows).toHaveLength(8);
    expect(rows[0]).toMatchObject({ productId: `${P}listingfee.property`, current: 49, wanted: 99, target: 99, state: 'different', onSale: true });
    // Featured alone is 199 at Apple, and the fee is 99.
    expect(rows[1]).toMatchObject({ productId: `${P}publishfeature.property.7d`, boostDays: 7, current: 199, wanted: 298, target: 298 });
    expect(apple.posts).toHaveLength(0);
  });

  it('signs its requests as Apple asks', async () => {
    const { service, apple } = setup();
    await service.compare(FEES);
    const claims = verify(apple.auth[0].replace('Bearer ', ''), publicKey, { algorithms: ['ES256'], complete: true }) as any;
    expect(claims.header.kid).toBe('KEY1');
    expect(claims.payload).toMatchObject({ iss: 'issuer-1', aud: 'appstoreconnect-v1' });
    expect(claims.payload.exp - claims.payload.iat).toBeLessThanOrEqual(1200);
  });

  it('never repeats the key when it cannot be read', async () => {
    const { service } = setup({ ...ENV, APP_STORE_CONNECT_PRIVATE_KEY_BASE64: Buffer.from('SECRETSTUFF').toString('base64') });
    await expect(service.compare(FEES)).rejects.toThrow('The App Store Connect key on this server cannot be read');
  });

  it('sends every price that differs, and holds the US price that Apple converts from the Indian one', async () => {
    const { service, apple } = setup();
    const { rows } = await service.update(FEES);
    expect(apple.posts).toHaveLength(8);
    expect(rows.every((r) => r.state === 'same')).toBe(true);
    const fee = apple.posts.find((p) => p.data.relationships.inAppPurchase.data.id === 'listingfee.property');
    expect(fee.data.relationships.baseTerritory.data.id).toBe('IND');
    expect(sent(fee)).toEqual([
      { point: 'listingfee.property|USA|0.99', startDate: null, endDate: null },
      { point: 'listingfee.property|IND|99', startDate: null, endDate: null },
    ]);
    expect(fee.data.relationships.manualPrices.data.map((d: any) => d.id)).toEqual(fee.included.map((i: any) => i.id));
  });

  it("keeps other countries' own prices and planned changes, and drops finished ones", async () => {
    const { service, apple } = setup();
    apple.base = 'USA';
    apple.manual['listingfee.property'] = [
      { territory: 'IND', price: 49 },
      { territory: 'USA', price: 2, startDate: '2020-01-01', endDate: '2021-01-01' },
      { territory: 'USA', price: 10, startDate: '2021-01-01', endDate: '2999-01-01' },
      { territory: 'USA', price: 12, startDate: '2999-01-01' },
    ];
    await service.update(FEES, `${P}listingfee.property`);
    expect(apple.posts).toHaveLength(1);
    expect(sent(apple.posts[0])).toEqual([
      { point: 'listingfee.property|USA|10', startDate: null, endDate: '2999-01-01' },
      { point: 'listingfee.property|USA|12', startDate: '2999-01-01', endDate: null },
      { point: 'listingfee.property|IND|99', startDate: null, endDate: null },
    ]);
  });

  it('leaves a matching price alone, unless a change planned at Apple would undo it', async () => {
    const { service, apple } = setup();
    apple.manual['listingfee.property'] = [{ territory: 'IND', price: 99 }];
    apple.manual['listingfee.other'] = [
      { territory: 'IND', price: 99, endDate: '2999-01-01' },
      { territory: 'IND', price: 49, startDate: '2999-01-01' },
    ];
    const { rows } = await service.compare(FEES);
    expect(rows.find((r) => r.productId === `${P}listingfee.property`)?.state).toBe('same');
    expect(rows.find((r) => r.productId === `${P}listingfee.other`)?.state).toBe('different');
  });

  it('leaves products alone when the category owes no fee', async () => {
    const { service, apple } = setup();
    const { rows } = await service.update({ property: 0, other: 99 });
    expect(rows.filter((r) => r.tier === 'property').every((r) => r.state === 'no_fee')).toBe(true);
    expect(apple.posts).toHaveLength(4);
  });

  it('says which product failed and why, and still sends the rest', async () => {
    const { service, apple } = setup();
    apple.failPost = 'listingfee.other';
    apple.missing = ['publishfeature.property.7d'];
    const { rows } = await service.update(FEES);
    expect(apple.posts).toHaveLength(6);
    expect(rows.find((r) => r.productId === `${P}listingfee.other`)).toMatchObject({ state: 'different', current: 49, note: 'Apple answered 409: Not allowed' });
    expect(rows.find((r) => r.productId === `${P}publishfeature.property.7d`)).toMatchObject({ state: 'unavailable', note: 'Not found in App Store Connect' });
  });
});
