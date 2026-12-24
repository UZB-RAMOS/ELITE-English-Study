import { hasChannelReward, payChannelReward } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { api, ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { channelName, isChannelMember, telegramReady } from '@/lib/telegram';

/** Coins for joining the school channel: once, and only after Telegram confirms the membership. */
export const POST = api({ roles: ['STUDENT'], perMinute: 5 }, async ({ user }) => {
  if (!telegramReady() || !channelName()) throw new ApiError('NOT_CONFIGURED');
  if (!user.telegramId) throw new ApiError('INVALID_STATE');
  if (await hasChannelReward(db(), user.id)) throw new ApiError('ALREADY_DONE');
  const member = await isChannelMember(user.telegramId);
  if (member === null) throw new ApiError('INTERNAL');
  if (!member) throw new ApiError('NOT_MEMBER');
  await payChannelReward(db(), user.id, economyConfig.channelCoin);
  return null;
});
