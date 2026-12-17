import { rankLeaderboardRows, scoreLeaderboardRow } from '@nowcoding/cloud-core';
import { arenaConsents, getDb, leaderboardEntries, usageBuckets, users } from '@nowcoding/cloud-db';
import { computeStreakFromLocalDays } from '@nowcoding/core';
import { type LeaderboardQuery, formatPublicLeaderboardValue } from '@nowcoding/core/cloud';
import { sql } from 'drizzle-orm';
import { estimateAcceptedBucketTimeSavedMinutesForLeaderboard as estimateMinutes } from './leaderboard-metrics';

type Activity = {
  id: string;
  username: string;
  avatar: string | null;
  day: string;
  today: string;
  source: string;
  family: string;
  tokens: string;
  output: string;
  requests: string;
  seconds: string;
  cost: string;
  excluded: string[] | null;
};

export function scopePart(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'unknown'
  );
}

// Keep the public view correct even when snapshot jobs are disabled. Reduce to local
// calendar days in the database. A withdrawn, paused or moderated user never enters the set.
export async function acceptedActivity(
  now: Date,
  range: LeaderboardQuery['range'],
  scoped: boolean,
) {
  const days = Number.parseInt(range, 10);
  const stamp = now.toISOString();
  const source = scoped ? sql`b.source` : sql`''::text`;
  const family = scoped
    ? sql`split_part(regexp_replace(b.model, '[/: -]', ' ', 'g'), ' ', 1)`
    : sql`''::text`;
  return getDb().execute<Activity>(sql`
    with eligible as (
      select u.id,u.username,u.avatar_url,coalesce(u.timezone,'UTC') as zone,
        (${stamp}::timestamptz at time zone coalesce(u.timezone,'UTC'))::date as today,
        c.public_fields,
        (select jsonb_agg(concat(e.range,'/',e.scope,'/',e.metric)) from ${leaderboardEntries} e
          where e.user_id = u.id and e.excluded_at is not null) as excluded
      from ${users} u join ${arenaConsents} c on c.user_id = u.id
      where c.joined is true and u.username is not null and u.hidden_at is null
        and u.profile_paused_at is null
    )
    select p.id,p.username,p.avatar_url as avatar,p.today::text as today,
      (b.bucket_start at time zone p.zone)::date::text as day,
      ${source} as source,${family} as family,
      sum(b.total_tokens)::text as tokens, sum(b.completion_tokens)::text as output,
      sum(b.request_count)::text as requests,
      sum(least(greatest(b.request_count,1)*60,3600))::text as seconds,
      sum(case when p.public_fields ? 'estimatedCost' then b.cost_usd else 0 end)::text as cost,
      p.excluded
    from eligible p join ${usageBuckets} b on b.user_id = p.id
    where b.excluded_from_arena_at is null and b.total_tokens > 0
      and b.bucket_start <= ${stamp}
      and b.bucket_start >= ((p.today - ${days - 1}::int)::timestamp at time zone p.zone)
    group by 1,2,3,4,5,6,7,13
  `);
}

export function rankActivity(rows: Activity[], query: LeaderboardQuery) {
  const { range, scope, metric } = query;
  const days = Number.parseInt(range, 10);
  const grouped = new Map<
    string,
    {
      userId: string;
      username: string;
      avatarUrl: string | null;
      today: string;
      dates: Set<string>;
      totalTokens: number;
      activeSeconds: number;
      costUsd: number;
      completionTokens: number;
      requestCount: number;
    }
  >();
  for (const row of rows) {
    if (row.excluded?.includes(`${range}/${scope}/${metric}`)) continue;
    if (
      scope !== 'all' &&
      scope !== `source:${scopePart(row.source)}` &&
      scope !== `model_family:${scopePart(row.family)}`
    )
      continue;
    if (Date.parse(row.today) - Date.parse(row.day) >= days * 86_400_000 || row.day > row.today)
      continue;
    const current = grouped.get(row.id) ?? {
      userId: row.id,
      username: row.username,
      avatarUrl: row.avatar,
      today: row.today,
      dates: new Set<string>(),
      totalTokens: 0,
      activeSeconds: 0,
      costUsd: 0,
      completionTokens: 0,
      requestCount: 0,
    };
    current.dates.add(row.day);
    current.totalTokens += Number(row.tokens);
    current.activeSeconds += Number(row.seconds);
    current.costUsd += Number(row.cost);
    current.completionTokens += Number(row.output);
    current.requestCount += Number(row.requests);
    grouped.set(row.id, current);
  }
  return rankLeaderboardRows(
    [...grouped.values()]
      .map((item) => {
        const score = scoreLeaderboardRow({
          ...item,
          metric,
          currentStreak: computeStreakFromLocalDays(item.dates, item.today).current,
          timeSavedMinutes: estimateMinutes({ ...item, activeDays: item.dates.size }),
        });
        return {
          userId: item.userId,
          username: item.username,
          avatarUrl: item.avatarUrl,
          score,
          publicValue: formatPublicLeaderboardValue({ metric, value: score }),
        };
      })
      .filter((row) => row.score > 0),
  ).slice(0, 100);
}

export async function readLeaderboard(query: LeaderboardQuery, now = new Date()) {
  const rows = await acceptedActivity(now, query.range, query.scope !== 'all');
  return {
    ...query,
    generatedAt: now.toISOString(),
    label: 'self-reported AI coding activity',
    entries: rankActivity(rows, query).map(({ rank, username, avatarUrl, publicValue }) => ({
      rank,
      username,
      avatarUrl,
      publicValue,
      scoreCapped: publicValue.endsWith('+'),
    })),
  };
}
