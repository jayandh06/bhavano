import type { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import { findMapsLink, parseCoordinates, parseMapsUrl, placeNameFromMapsUrl, pointFromMapsUrl } from '@bhavano/types/mapsLink';
import type { PrismaService } from '../prisma/prisma.service';
import { LocationsService } from './locations.service';

const pointIn = (link: string) => pointFromMapsUrl(parseMapsUrl(link)!);

describe('reading a Google Maps link', () => {
  // Shapes taken from real shared links.
  it.each([
    [
      'a place: its own point, not the middle of the screen',
      'https://www.google.com/maps/place/Noel+Focus/@10.0005506,76.3473258,17z/data=!3m1!5s0x3b:0xbb!4m7!3m6!1s0x3b:0xed!8m2!3d10.0005506!4d76.3495145!15sCnF?entry=tts',
      { lat: 10.0005506, lng: 76.3495145 },
    ],
    ['a dropped pin', 'https://www.google.com/maps/search/-4.076320,+64.806381?entry=tts', { lat: -4.07632, lng: 64.806381 }],
    ['a pin shared from a phone', 'https://maps.google.com/?q=12.971600,77.594600&entry=gps', { lat: 12.9716, lng: 77.5946 }],
    ['a search address', 'https://www.google.com/maps/search/?api=1&query=12.971600%2C77.594600', { lat: 12.9716, lng: 77.5946 }],
    ['only a map view', 'https://www.google.com/maps/@12.9716,77.5946,15z', { lat: 12.9716, lng: 77.5946 }],
    ['directions, which have several points', 'https://www.google.com/maps/dir/12.9716,77.5946/12.9816,77.6046/data=!3d12.9!4d77.5', null],
    ['a name only', 'https://maps.google.com/?q=Whitefield,+Bengaluru&ftid=0x1:0x2', null],
    ['a map view with a name but no point', 'https://www.google.com/maps/place/India/@19.7,61.0,4z', null],
  ])('%s', (_name, link, expected) => {
    expect(pointIn(link)).toEqual(expected);
  });

  it('takes the name when there is no point', () => {
    expect(placeNameFromMapsUrl(parseMapsUrl('https://maps.google.com/?q=Whitefield,+Bengaluru&ftid=0x1:0x2')!)).toBe('Whitefield, Bengaluru');
    expect(placeNameFromMapsUrl(parseMapsUrl('https://www.google.com/maps/place/Sector+5+HSR/@12.9,77.6,17z')!)).toBe('Sector 5 HSR');
  });

  it('finds a link among other words, and nothing in an address', () => {
    expect(findMapsLink('Plot is here https://maps.app.goo.gl/AbC123 call me')).toBe('https://maps.app.goo.gl/AbC123');
    expect(findMapsLink('maps.app.goo.gl/AbC123')).toBe('https://maps.app.goo.gl/AbC123');
    expect(findMapsLink('12 MG Road, Bengaluru')).toBeNull();
  });

  it('reads bare coordinates only when they are clearly coordinates', () => {
    expect(parseCoordinates('12.971600, 77.594600')).toEqual({ lat: 12.9716, lng: 77.5946 });
    for (const text of ['12, 34', '12.5, 77.5', '95.1234, 77.5946', '0.0000, 0.0000', '560001']) expect(parseCoordinates(text)).toBeNull();
  });

  it.each([
    'https://evil.example/maps/@12.97,77.59,15z',
    'https://maps.app.goo.gl.evil.example/x',
    'https://google.com@evil.example/maps',
    'https://www.google.com/url?q=https://evil.example',
    'https://goo.gl/abc',
    'https://maps.google.com:8080/',
    'file:///maps/x',
    'http://169.254.169.254/maps/',
  ])('refuses %s', (link) => {
    expect(parseMapsUrl(link)).toBeNull();
  });
});

describe('LocationsService.resolveMapsLink', () => {
  const service = new LocationsService(
    {} as PrismaService,
    { get: () => 'key' } as unknown as ConfigService,
    { info: jest.fn(), error: jest.fn() } as unknown as PinoLogger,
  );
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });
  const redirects = (location: string | null) => new Response(null, { status: location ? 302 : 404, headers: location ? { location } : {} });
  function mockFetch(answer: (url: string) => Response) {
    const mock = jest.fn((url: string) => Promise.resolve(answer(url)));
    global.fetch = mock as unknown as typeof fetch;
    return mock;
  }

  it('opens a short link and reads the point', async () => {
    const mock = mockFetch(() => redirects('https://www.google.com/maps/search/12.971600,+77.594600?entry=tts'));
    await expect(service.resolveMapsLink('https://maps.app.goo.gl/abc')).resolves.toEqual({ lat: 12.9716, lng: 77.5946 });
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0]).toEqual(['https://maps.app.goo.gl/abc', expect.objectContaining({ redirect: 'manual' })]);
  });

  it('never requests another site, whether pasted or redirected to', async () => {
    const mock = mockFetch(() => redirects('http://169.254.169.254/latest/meta-data'));
    await expect(service.resolveMapsLink('https://evil.example/maps/')).resolves.toBeNull();
    expect(mock).not.toHaveBeenCalled();
    await expect(service.resolveMapsLink('https://maps.app.goo.gl/abc')).resolves.toBeNull();
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('gives up on a dead link and on a loop', async () => {
    mockFetch(() => redirects(null));
    await expect(service.resolveMapsLink('https://maps.app.goo.gl/gone')).resolves.toBeNull();
    const mock = mockFetch(() => redirects('https://maps.app.goo.gl/abc'));
    await expect(service.resolveMapsLink('https://maps.app.goo.gl/abc')).resolves.toBeNull();
    expect(mock).toHaveBeenCalledTimes(4);
  });

  it('looks a place up by name when the link has no point', async () => {
    const mock = mockFetch((url) =>
      url.startsWith('https://maps.googleapis.com/')
        ? Response.json({ status: 'OK', candidates: [{ geometry: { location: { lat: 12.97, lng: 77.75 } } }] })
        : redirects('https://maps.google.com/?q=Whitefield,+Bengaluru&ftid=0x1:0x2'),
    );
    await expect(service.resolveMapsLink('https://maps.app.goo.gl/abc')).resolves.toEqual({ lat: 12.97, lng: 77.75 });
    expect(mock.mock.calls[1][0]).toContain('input=Whitefield%2C%20Bengaluru');
  });
});
