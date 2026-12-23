import { BadGatewayException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import type { ApplePrices } from '@bhavano/types/applePrices';
import { AdminGuard } from '../../auth/guards/auth.guard';
import { PlatformFeeSettingsService } from '../../plans/platform-fee-settings.service';
import { ApplePricesQueryDto, UpdateApplePricesDto } from '../dto/apple-prices.dto';
import { AppStoreConnectError } from './app-store-connect.client';
import { ApplePricesService, appleFeesOf } from './apple-prices.service';

@Controller('admin/apple-prices')
@UseGuards(AdminGuard)
export class ApplePricesController {
  constructor(
    private readonly prices: ApplePricesService,
    private readonly fees: PlatformFeeSettingsService,
  ) {}

  @Get()
  async compare(@Query() query: ApplePricesQueryDto): Promise<ApplePrices> {
    const saved = appleFeesOf(await this.fees.getSettings());
    return this.answer(() => this.prices.compare({ property: query.property ?? saved.property, other: query.other ?? saved.other }));
  }

  /** Always from the saved fee, never one sent with the request: the iPhone must charge what the website and Android do. */
  @Post()
  async update(@Body() dto: UpdateApplePricesDto): Promise<ApplePrices> {
    const saved = appleFeesOf(await this.fees.getSettings());
    return this.answer(() => this.prices.update(saved, dto.productId));
  }

  private async answer(run: () => Promise<ApplePrices>): Promise<ApplePrices> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof AppStoreConnectError) throw new BadGatewayException(error.message);
      if (error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError')) {
        throw new BadGatewayException('Apple could not be reached');
      }
      throw error;
    }
  }
}
