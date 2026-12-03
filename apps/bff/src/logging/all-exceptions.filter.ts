import { ArgumentsHost, Catch, Injectable, PayloadTooLargeException, ServiceUnavailableException } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import type { Request } from 'express';
import type { RequestUser } from '../auth/guards/auth.guard';
import { logPhotoRejected } from '../uploads/photo-rejection';

/** Prisma's own error codes are always `P` + 4 digits (e.g. P2007 for a bad enum value — see the
 * `plot`/`commercial` migration incident this was built to catch). Duck-typed rather than
 * `instanceof PrismaClientKnownRequestError` so this doesn't need a direct Prisma import here. */
function prismaCodeOf(exception: unknown): string | undefined {
  const code = (exception as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^P\d{4}$/.test(code) ? code : undefined;
}

/** The two listing-photo upload routes. Multer refuses an oversized file before any handler runs, so it is counted here. */
const PHOTO_UPLOAD_PATH = /^\/(uploads|listings\/[^/]+\/photos)\/?(\?|$)/;

/** Catches anything that escapes normal request handling and logs it (level "error", full stack,
 * correlation/user context, Prisma error code if applicable) before delegating to Nest's own
 * `BaseExceptionFilter` — this only adds logging, the client-facing error response is completely
 * unchanged. Registered as a global APP_FILTER in LoggingModule. */
@Injectable()
@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  constructor(
    httpAdapterHost: HttpAdapterHost,
    @InjectPinoLogger(AllExceptionsFilter.name) private readonly logger: PinoLogger,
  ) {
    super(httpAdapterHost.httpAdapter);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const request = host.switchToHttp().getRequest<Request & { user?: RequestUser; id?: string }>();

    if (exception instanceof PayloadTooLargeException && PHOTO_UPLOAD_PATH.test(request.url)) {
      logPhotoRejected('too_large');
    }

    const prismaCode = prismaCodeOf(exception);
    if (prismaCode === 'P2021' || prismaCode === 'P2022') {
      const migrationHint = new ServiceUnavailableException(
        'Database schema is out of date — run `npx prisma migrate deploy` on the BFF service.',
      );
      this.logger.error(
        {
          err: exception,
          reqId: request.id,
          userId: request.user?.id ?? null,
          method: request.method,
          path: request.url,
          prismaCode,
        },
        'Prisma schema mismatch',
      );
      super.catch(migrationHint, host);
      return;
    }

    this.logger.error(
      {
        err: exception,
        reqId: request.id,
        userId: request.user?.id ?? null,
        method: request.method,
        path: request.url,
        prismaCode: prismaCodeOf(exception),
      },
      'Unhandled exception',
    );

    super.catch(exception, host);
  }
}
