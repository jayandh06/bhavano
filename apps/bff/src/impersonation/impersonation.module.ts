import { Global, Module } from '@nestjs/common';
import { ImpersonationController } from './impersonation.controller';
import { ImpersonationService } from './impersonation.service';

/** Global so AuthGuard / OptionalAuthGuard, which every module instantiates for itself, can
 * check viewing sessions. See docs/plans/admin-view-as-user.md. */
@Global()
@Module({
  controllers: [ImpersonationController],
  providers: [ImpersonationService],
  exports: [ImpersonationService],
})
export class ImpersonationModule {}
