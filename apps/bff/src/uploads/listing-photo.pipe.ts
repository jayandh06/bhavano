import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import {
  listingPhotoMimeType,
  photoRejectMessage,
  photoRejectReason,
  sniffPhotoFormat,
} from '@bhavano/types/photoFormats';
import { logPhotoRejected } from './photo-rejection';

/** Decides what an uploaded listing photo is from its bytes, not from the type the client declared: a good JPEG with a wrong
 * label is accepted, and anything else wearing a JPEG label is refused by name. The real type replaces `mimetype`, which the
 * stored extension and content type are taken from. A missing file passes through for the caller's own "No file uploaded". */
@Injectable()
export class ListingPhotoPipe implements PipeTransform<
  Express.Multer.File | undefined
> {
  transform(
    file: Express.Multer.File | undefined,
  ): Express.Multer.File | undefined {
    if (!file) return file;
    const format = sniffPhotoFormat(file.buffer);
    const mimeType = listingPhotoMimeType(format);
    if (!mimeType) {
      const reason = photoRejectReason(format);
      logPhotoRejected(reason, {
        declaredType: file.mimetype,
        bytes: file.size,
      });
      throw new BadRequestException(photoRejectMessage(reason));
    }
    return { ...file, mimetype: mimeType };
  }
}
