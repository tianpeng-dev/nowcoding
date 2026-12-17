import { type CardData, renderShareCard, resolveStyle } from '@nowcoding/badge/card';
import { deriveLiveStatus } from '@nowcoding/core';
import { formatCompactTokenTotal } from './card-labels';
import { cardSnapshot } from './card-snapshot';
import {
  type ProfileNow,
  type ProfileStats,
  type PublicProfileUser,
  getProfileSnapshot,
  getPublicProfileUser,
} from './profile-data';

export function profileCardData(
  user: PublicProfileUser,
  stats: ProfileStats,
  now: ProfileNow,
): CardData {
  return {
    name: user.displayName || user.username,
    username: user.username,
    message: user.nowText,
    source: now.currentSource,
    model: stats.topModel,
    status:
      user.showLive === false
        ? 'private'
        : deriveLiveStatus(
            now.lastActiveAt ? new Date(now.lastActiveAt) : null,
            new Date(now.generatedAt),
          ),
    lastActiveAt: now.lastActiveAt,
    asOf: now.generatedAt,
    timezone: user.timezone,
    days: stats.sparkline,
    streak: stats.streak,
    tokens: formatCompactTokenTotal(stats.totalTokens),
    period: stats.period,
  };
}

export async function renderProfileCard(username: string, style: string | null, social = false) {
  const user = await getPublicProfileUser(username);
  const data = await cardSnapshot(username, user, async () => {
    if (!user) throw new Error('profile_not_found');
    const { stats, now } = await getProfileSnapshot(user);
    return profileCardData(user, stats, now);
  });
  return data ? renderShareCard(data, resolveStyle(style, user?.cardStyle), social) : null;
}
