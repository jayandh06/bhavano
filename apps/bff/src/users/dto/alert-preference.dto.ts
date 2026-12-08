import { ArrayMaxSize, IsArray, IsIn, IsOptional } from 'class-validator';
import { OWNER_ALERT_CHANNELS, SWITCHABLE_OWNER_CHANNELS } from '@bhavano/types/ownerAlerts';

/** The channels in the order to try them, and/or the channels switched off. Either may be left out to keep what is stored (older apps send only
 * `channels`; the on/off switches send only `offChannels`). An order may list fewer than all four (the rest are appended in the default order);
 * unknown names are rejected. */
export class UpdateAlertPreferenceDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(OWNER_ALERT_CHANNELS.length)
  @IsIn(OWNER_ALERT_CHANNELS as readonly string[], { each: true })
  channels?: string[];

  /** Replaces the whole set of switched-off channels; an empty list turns everything back on. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(SWITCHABLE_OWNER_CHANNELS.length)
  @IsIn(SWITCHABLE_OWNER_CHANNELS as readonly string[], { each: true })
  offChannels?: string[];
}
