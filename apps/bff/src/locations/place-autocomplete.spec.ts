import type { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import type { PrismaService } from '../prisma/prisma.service';
import { LocationsController } from './locations.controller';
import { LocationsService } from './locations.service';

describe('GET /locations/place-autocomplete', () => {
  const service = new LocationsService(
    {} as PrismaService,
    { get: () => 'key' } as unknown as ConfigService,
    { info: jest.fn(), error: jest.fn() } as unknown as PinoLogger,
  );
  const controller = new LocationsController(service);
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  async function requested(...args: Parameters<LocationsController['placeAutocomplete']>): Promise<URL> {
    const mock = jest.fn((_url: string) => Promise.resolve(new Response(JSON.stringify({ status: 'ZERO_RESULTS', predictions: [] }))));
    global.fetch = mock as unknown as typeof fetch;
    await controller.placeAutocomplete(...args);
    return new URL(mock.mock.calls[0][0]);
  }

  it('puts places near the given point first', async () => {
    const { searchParams } = await requested('mg road', '12.97160', '77.59460');
    expect(searchParams.get('location')).toBe('12.97,77.59');
    expect(searchParams.get('radius')).toBe('40000');
    expect(searchParams.has('strictbounds')).toBe(false);
  });

  it.each([
    ['no point, as older apps send', undefined, undefined],
    ['half a point', '12.97', undefined],
    ['an unreadable point', 'abc', '77.59'],
    ['an impossible point', '912.97', '77.59'],
  ])('searches the whole country with %s', async (_name, lat, lng) => {
    const { searchParams } = await requested('mg road', lat, lng);
    expect(searchParams.get('input')).toBe('mg road');
    expect(searchParams.has('location')).toBe(false);
  });
});
