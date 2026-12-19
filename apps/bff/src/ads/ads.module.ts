import { Module } from '@nestjs/common';
import { GoogleAdsConversionProvider } from './google-ads-conversion.provider';
import { GoogleAdsSpendProvider } from './google-ads-spend.provider';

@Module({
  providers: [GoogleAdsConversionProvider, GoogleAdsSpendProvider],
  exports: [GoogleAdsConversionProvider, GoogleAdsSpendProvider],
})
export class AdsModule {}
