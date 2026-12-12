import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { NOTIFICATION_CATEGORY_IDS, type NotificationCategory } from '@bhavano/types/notificationLog';

/** `from`/`to` arrive as full ISO strings with an offset already applied by the admin page, same
 * convention as ListPageVisitsDto/PostFunnelQueryDto. `channel`/`category`/`kind`/`userId` narrow both the
 * overview and the per-day detail rows to a single channel (`skipped` = decided not to send), group of kinds, kind, or
 * recipient — see AdminService.getNotificationOverview/getNotificationDayDetail. `kind` has
 * no fixed enum here (unlike `channel`) because nothing in the codebase centralizes the kind
 * strings each notification call site logs under; valid values come from
 * AdminService.getNotificationKinds instead of being hardcoded. */
export class NotificationLogQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsIn(['email', 'whatsapp', 'push', 'sms', 'in_app', 'skipped'])
  channel?: string;

  @IsOptional()
  @IsIn(NOTIFICATION_CATEGORY_IDS)
  category?: NotificationCategory;

  @IsOptional()
  @IsString()
  kind?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}
