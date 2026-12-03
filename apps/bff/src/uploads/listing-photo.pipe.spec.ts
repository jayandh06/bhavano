import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { sniffPhotoFormat } from '@bhavano/types/photoFormats';
import { ListingPhotoPipe } from './listing-photo.pipe';

const pipe = new ListingPhotoPipe();
const image = () =>
  sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } });
const upload = (buffer: Buffer, mimetype: string) =>
  ({
    buffer,
    mimetype,
    size: buffer.length,
    originalname: 'photo',
  }) as Express.Multer.File;
/** The start of an ISO-BMFF file: an ftyp box with a major brand and compatible brands. */
const ftyp = (major: string, ...compatible: string[]) => {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(16 + compatible.length * 4);
  return Buffer.concat([
    size,
    Buffer.from(`ftyp${major}`),
    Buffer.alloc(4),
    Buffer.from(compatible.join('')),
  ]);
};

describe('ListingPhotoPipe', () => {
  it.each(['jpeg', 'png', 'webp', 'gif'] as const)(
    'takes a %s under the type its bytes say, whatever was declared',
    async (format) => {
      const buffer = await image().toFormat(format).toBuffer();
      expect(
        pipe.transform(upload(buffer, 'application/octet-stream'))?.mimetype,
      ).toBe(`image/${format}`);
    },
  );

  it.each([
    ['HEIC', ftyp('heic', 'mif1', 'heic'), /HEIC format/],
    ['AVIF', ftyp('mif1', 'avif', 'miaf'), /AVIF file/],
    [
      'SVG',
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      /SVG file/,
    ],
    ['TIFF', Buffer.from([0x49, 0x49, 0x2a, 0x00, 0, 0, 0, 0]), /TIFF file/],
    ['text', Buffer.from('hello'), /isn't a photo/],
  ])('refuses %s labelled as a JPEG, by name', (_name, buffer, message) => {
    expect(() => pipe.transform(upload(buffer, 'image/jpeg'))).toThrow(
      BadRequestException,
    );
    expect(() => pipe.transform(upload(buffer, 'image/jpeg'))).toThrow(message);
  });

  it('reads a real AVIF as AVIF', async () => {
    expect(sniffPhotoFormat(await image().avif().toBuffer())).toBe('avif');
  });

  it('leaves a missing file to the controller', () => {
    expect(pipe.transform(undefined)).toBeUndefined();
  });
});
