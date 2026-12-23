import { DEFAULT_CALLBACK_REQUEST_SETTINGS, type CallbackRequestSettingsDto } from '@bhavano/types/callbackRequest';
import { MARKET } from '../market/market-config';
import type { PrismaService } from '../prisma/prisma.service';

const SETTINGS_ID = 'default';

/** Phone callbacks need a market with SMS / WhatsApp codes and alerts; the US has the email version (guest-enquiries). */
export const callbacksInMarket = (): boolean => MARKET.phoneAlerts;

/** Any read problem counts as "off", like the other switches. */
export async function getCallbackRequestSettings(prisma: Pick<PrismaService, 'callbackRequestSetting'>): Promise<CallbackRequestSettingsDto> {
  if (!callbacksInMarket()) return DEFAULT_CALLBACK_REQUEST_SETTINGS;
  try {
    const row = await prisma.callbackRequestSetting.findUnique({ where: { id: SETTINGS_ID } });
    return row ? { pg: row.pg, rent: row.rent, sell: row.sell } : DEFAULT_CALLBACK_REQUEST_SETTINGS;
  } catch {
    return DEFAULT_CALLBACK_REQUEST_SETTINGS;
  }
}

export async function setCallbackRequestSettings(
  prisma: Pick<PrismaService, 'callbackRequestSetting'>,
  { pg, rent, sell }: CallbackRequestSettingsDto,
): Promise<CallbackRequestSettingsDto> {
  const data = { pg, rent, sell };
  await prisma.callbackRequestSetting.upsert({ where: { id: SETTINGS_ID }, update: data, create: { id: SETTINGS_ID, ...data } });
  return getCallbackRequestSettings(prisma);
}
