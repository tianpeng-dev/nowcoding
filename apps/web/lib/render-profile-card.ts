import { getEnv, getOwnerProfile, getServerPrivacy } from '@/lib/env';
import { parseCardPeriod, toNowResponse } from '@/lib/public-surface';
import { renderReadmeCardSvg } from '@/lib/readme-card';
import { getDb, getNowActivity, getPeriodStats, getStreak } from '@nowcoding/db';
import type { NextRequest } from 'next/server';

export async function renderProfileCard(req: NextRequest, social = false) {
  const env = getEnv();
  const owner = getOwnerProfile();
  const privacy = getServerPrivacy();
  const query = req.nextUrl.searchParams;
  const period = parseCardPeriod(query.get('period'));
  const options = { now: new Date(), timezone: owner.timezone };
  const db = env.DATABASE_URL ? getDb(env.DATABASE_URL) : null;
  const [stats, streak, activity] = db
    ? await Promise.all([
        getPeriodStats(db, period, options),
        getStreak(db, options),
        getNowActivity(db, options),
      ])
    : [null, null, null];
  return renderReadmeCardSvg(
    {
      displayName: owner.displayName,
      githubHandle: owner.githubHandle,
      timezone: options.timezone,
      asOf: options.now.toISOString(),
      period,
      theme: query.get('theme') === 'dark' ? 'dark' : 'light',
      stats,
      streak: streak?.current ?? 0,
      live: toNowResponse(activity, privacy, options.now),
    },
    query.get('style') ?? undefined,
    social,
  );
}
