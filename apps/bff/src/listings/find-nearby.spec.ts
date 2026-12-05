import { NotFoundException } from '@nestjs/common';
import { ListingsService } from './listings.service';

const row = (
  id: string,
  areaId: string,
  name: string,
  lat: number | null,
  extra: Record<string, unknown> = {},
) => ({
  id,
  areaId,
  lat,
  lng: lat === null ? null : 73.8,
  category: 'apartment',
  transactionType: 'rent',
  attributes: { bedrooms: 2 },
  createdAt: new Date(),
  area: { name, lat: null, lng: null },
  ...extra,
});

function makeService(
  rows: ReturnType<typeof row>[],
  area: { cityId: string; lat: number | null; lng: number | null } | null,
) {
  const prisma = {
    area: { findUnique: jest.fn().mockResolvedValue(area) },
    // The first read lists the city's pins; the second loads the chosen rows for their cards.
    listing: {
      findMany: jest
        .fn()
        .mockImplementation(({ where }: { where: { id?: { in: string[] } } }) =>
          Promise.resolve(
            where.id
              ? rows
                  .filter((r) => where.id?.in.includes(r.id))
                  .map((r) => ({ ...r, owner: {} }))
              : rows,
          ),
        ),
    },
  };
  const service = Object.create(ListingsService.prototype) as ListingsService;
  Object.assign(service, {
    prisma,
    contactRevealService: {
      getRevealStatesForListings: jest.fn().mockResolvedValue(new Map()),
    },
    getFavouritedIds: jest.fn().mockResolvedValue(new Set()),
    toCardDto: (listing: { id: string }) => ({ id: listing.id }),
  });
  return service;
}

describe('findNearby', () => {
  const area = { cityId: 'c', lat: null, lng: null };

  it('returns other areas’ listings nearest first, with counts and the areas around', async () => {
    // 0.01 degrees of latitude is about 1.1 km.
    const service = makeService(
      [
        row('own', 'a', 'Home', 18.5),
        row('far', 'b', 'Far', 18.52, {
          transactionType: 'sell',
          category: 'house',
          attributes: { bedrooms: 7 },
        }),
        row('near', 'c', 'Near', 18.505),
        row('mid', 'c', 'Near', 18.51),
        row('beyond', 'd', 'Beyond', 18.7),
        row('unpinned', 'e', 'Unpinned', null),
      ],
      area,
    );
    const result = await service.findNearby('a');
    expect(result.radiusKm).toBe(3);
    expect(result.items.map((i) => i.listing.id)).toEqual([
      'near',
      'mid',
      'far',
    ]);
    expect(result.items.map((i) => i.distanceKm)).toEqual([0.5, 1, 2]);
    expect(result).toMatchObject({ total: 3, forSale: 1, forRent: 2 });
    expect(result.categories).toEqual([
      { category: 'apartment', count: 2 },
      { category: 'house', count: 1 },
    ]);
    expect(result.bedrooms).toEqual([
      { bedrooms: 2, count: 2 },
      { bedrooms: 5, count: 1 },
    ]);
    expect(result.areas.map((a) => [a.name, a.listings])).toEqual([
      ['Near', 2],
      ['Far', 1],
    ]);
  });

  it('is empty when the area cannot be placed, and 404s an unknown area', async () => {
    await expect(
      makeService([row('x', 'b', 'B', 18.5)], area).findNearby('a'),
    ).resolves.toMatchObject({ total: 0, items: [] });
    await expect(makeService([], null).findNearby('a')).rejects.toThrow(
      NotFoundException,
    );
  });
});
