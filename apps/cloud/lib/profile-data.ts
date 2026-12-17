import { devices, getDb, usageBuckets, usageSessions, users } from '@nowcoding/cloud-db';
import {
  type PeakActivityWindow,
  calendarDays,
  calendarStart,
  computeStreakFromLocalDays,
  deriveLiveStatus,
  estimateTimeSavedMinutes,
  formatTimeSaved,
  highlightedMilestone,
  toLocalDateKey as localDateKey,
  peakActivityWindow,
} from '@nowcoding/core';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { cache } from 'react';
export { localHourOfDay } from '@nowcoding/core';
export { localDateKey };

export type PublicProfileUser = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  timezone: string;
  showLive?: boolean;
  nowText?: string | null;
  cardStyle?: string;
  revision?: string;
};

export type ProfileStats = {
  period: string;
  timezone?: string;
  totalTokens: string;
  estimatedCostUsd: string | null;
  topModel: string | null;
  topSource: string | null;
  streak: number;
  timeSavedMinutes: number;
  peakActivity: PeakActivityWindow | null;
  milestone: string | null;
  sparkline: { date: string; totalTokens: string }[];
  generatedAt: string;
};

export type ProfileNow = {
  status: 'active' | 'idle' | 'offline' | 'private';
  lastActiveAt: string | null;
  currentSource: string | null;
  currentModel: string | null;
  todayTokens: string;
  todayEstimatedCostUsd: null;
  generatedAt: string;
};

export type HeatmapCell = {
  date: string;
  totalTokens: string;
};

export type ProfileHeatmap = {
  year: number;
  timezone: string;
  cells: HeatmapCell[];
  generatedAt: string;
};

const PERIOD_DAYS: Record<string, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};
const DEFAULT_PERIOD = '7d';
const DEFAULT_PERIOD_DAYS = 7;

export function buildPublicCost(_value: unknown): null {
  return null;
}

export function tokenTotalToString(value: unknown): string {
  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error('unsafe_token_total');
    }

    return value.toString();
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();

    if (!/^\d+$/.test(trimmed)) {
      throw new Error('unsafe_token_total');
    }

    return trimmed;
  }

  return '0';
}

export function formatTokenTotal(value: string): string {
  return BigInt(tokenTotalToString(value)).toLocaleString('en-US');
}

export function formatCloudTimeSaved(minutes: number): string {
  return formatTimeSaved(minutes);
}

type ProfileMilestoneInput = {
  totalTokens?: unknown;
  currentStreak?: number;
  activeDays30d?: number;
  timeSavedMinutes?: number;
  distinctSources30d?: number;
  peakActivityStartHour?: number | null;
  peakActivityActiveDays30d?: number;
};

export function selectProfileMilestone(input: ProfileMilestoneInput): string | null {
  const normalized = {
    ...input,
  } as Omit<ProfileMilestoneInput, 'totalTokens'> & { totalTokens?: bigint };

  if (input.totalTokens !== undefined) {
    normalized.totalTokens = BigInt(tokenTotalToString(input.totalTokens));
  }

  return highlightedMilestone(normalized);
}

type SparklineInputRow = {
  bucketStart?: Date;
  date?: string;
  totalTokens: unknown;
};

export function buildProfileSparkline(
  rows: SparklineInputRow[],
  timezone: string,
  now = new Date(),
): { date: string; totalTokens: string }[] {
  return summarizeDays(
    rows.flatMap((row) => {
      const date = row.date ?? (row.bucketStart ? localDateKey(row.bucketStart, timezone) : null);
      return date ? [{ date, totalTokens: tokenTotalToString(row.totalTokens) }] : [];
    }),
    '7d',
    timezone,
    now,
  ).sparkline;
}

export function isLocalDateInYear(dateKey: string, year: number): boolean {
  return dateKey.startsWith(`${year}-`);
}

export function getCurrentStreakFromLocalDates(
  localDates: string[],
  timezone: string,
  now = new Date(),
): number {
  return computeStreakFromLocalDays(localDates, localDateKey(now, timezone)).current;
}

function normalizePeriod(period: string | null): string {
  return period && (Object.hasOwn(PERIOD_DAYS, period) || period === 'all')
    ? period
    : DEFAULT_PERIOD;
}

function currentYear(): number {
  return new Date().getUTCFullYear();
}

export function normalizeHeatmapYear(year: string | null): number {
  const parsed = year ? Number(year) : currentYear();

  if (!Number.isInteger(parsed) || parsed < 1970 || parsed > 9999) {
    return currentYear();
  }

  return parsed;
}

export const getPublicProfileUser = cache(
  async (username: string): Promise<PublicProfileUser | null> => {
    const [user] = await getDb()
      .select({
        id: users.id,
        username: users.username,
        revision: sql<string>`greatest(${users.updatedAt},max(${devices.updatedAt}))::text`,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        timezone: users.timezone,
        showLive: users.showLive,
        nowText: users.nowText,
        cardStyle: users.cardStyle,
      })
      .from(users)
      .leftJoin(devices, eq(devices.userId, users.id))
      .where(
        and(
          eq(users.username, username),
          isNull(users.hiddenAt),
          isNull(users.profilePausedAt),
          // A login alone is not a publication. Existing users with past activity keep their URLs.
          sql`(${users.nowText} is not null or exists(select 1 from ${usageBuckets} b where b.user_id=${users.id} and b.total_tokens>0 and b.bucket_start<=now()))`,
        ),
      )
      .groupBy(users.id)
      .limit(1);

    if (!user?.username) {
      return null;
    }

    return {
      id: user.id,
      username: user.username,
      revision: user.revision,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone ?? 'UTC',
      showLive: user.showLive,
      nowText: user.nowText,
      cardStyle: user.cardStyle,
    };
  },
);

type DailyRow = { date: string; totalTokens: string };
type SnapshotRow = {
  daily: DailyRow[] | null;
  hourly: { hour: number; interactions: string }[] | null;
  sources: number;
  top_model: string | null;
  top_source: string | null;
  output_tokens: string;
  requests: string;
  last_active: string | null;
  last_source: string | null;
  last_model: string | null;
};

export function summarizeDays(rows: DailyRow[], period: string, timezone: string, now: Date) {
  const totalByDate = new Map<string, bigint>();
  const today = localDateKey(now, timezone);
  for (const row of rows) {
    if (row.date > today) continue;
    totalByDate.set(
      row.date,
      (totalByDate.get(row.date) ?? 0n) + BigInt(tokenTotalToString(row.totalTokens)),
    );
  }
  const dates =
    period === 'all'
      ? [...totalByDate.keys()].sort()
      : calendarDays(now, PERIOD_DAYS[period] ?? DEFAULT_PERIOD_DAYS, timezone);
  const sparkline = dates.map((date) => ({
    date,
    totalTokens: (totalByDate.get(date) ?? 0n).toString(),
  }));
  const active = [...totalByDate].filter(([, amount]) => amount > 0n).map(([day]) => day);
  return {
    sparkline,
    totalTokens: sparkline.reduce((sum, day) => sum + BigInt(day.totalTokens), 0n).toString(),
    allTokens: [...totalByDate.values()].reduce((sum, amount) => sum + amount, 0n),
    activeDays: sparkline.filter((row) => row.totalTokens !== '0').length,
    activeDays30d: calendarDays(now, 30, timezone).filter(
      (day) => (totalByDate.get(day) ?? 0n) > 0n,
    ).length,
    streak: getCurrentStreakFromLocalDates(active, timezone, now),
    todayTokens: (totalByDate.get(today) ?? 0n).toString(),
  };
}

// Read the graph, headline and Now together so an upload cannot change just one of them.
// Aggregate in Postgres and transfer only days, hours and the two top labels.
export async function getProfileSnapshot(
  user: PublicProfileUser,
  requestedPeriod: string | null = '7d',
  now = new Date(),
): Promise<{ stats: ProfileStats; now: ProfileNow }> {
  const period = normalizePeriod(requestedPeriod);
  const start =
    period === 'all'
      ? null
      : calendarStart(now, PERIOD_DAYS[period] ?? DEFAULT_PERIOD_DAYS, user.timezone);
  const instant = now.toISOString();
  const [row] = await getDb().execute<SnapshotRow>(sql`
    with activity as (
      select bucket_start, source, model, total_tokens, completion_tokens, request_count,
        bucket_start at time zone ${user.timezone} as local_time
      from ${usageBuckets}
      where user_id = ${user.id} and bucket_start <= ${instant} and total_tokens > 0
    ), recent as (
      select * from activity ${start ? sql`where bucket_start >= ${start.toISOString()}` : sql``}
    ), days as (
      select to_char(local_time, 'YYYY-MM-DD') as date, sum(total_tokens)::text as "totalTokens"
      from activity group by 1
    ), hours as (
      select extract(hour from local_time)::int as hour,
        sum(greatest(request_count, 1))::text as interactions from recent group by 1
    ), latest as (
      (select last_message_at as at, source from ${usageSessions}
        where user_id = ${user.id} and last_message_at <= ${instant} order by last_message_at desc limit 1)
      union all
      (select bucket_start as at, source from activity order by bucket_start desc, source limit 1)
    ), last_event as (select * from latest order by at desc, source limit 1)
    select
      (select jsonb_agg(days) from days) as daily,
      (select jsonb_agg(hours) from hours) as hourly,
      (select count(distinct source)::int from activity where bucket_start >= ${calendarStart(now, 30, user.timezone).toISOString()}) as sources,
      (select model from recent group by model order by sum(total_tokens) desc, model limit 1) as top_model,
      (select source from recent group by source order by sum(total_tokens) desc, source limit 1) as top_source,
      coalesce(sum(completion_tokens),0)::text as output_tokens,
      coalesce(sum(request_count),0)::text as requests,
      (select at::text from last_event) as last_active,
      (select source from last_event) as last_source,
      (select model from activity where source = (select source from last_event)
         order by bucket_start desc, total_tokens desc, model limit 1) as last_model
    from recent
  `);
  if (!row) throw new Error('profile_snapshot_unavailable');
  const days = summarizeDays(row.daily ?? [], period, user.timezone, now);
  const hourCounts = Array.from({ length: 24 }, () => 0);
  for (const { hour, interactions } of row.hourly ?? []) {
    hourCounts[hour] = Math.min(Number.MAX_SAFE_INTEGER, Number(interactions));
  }
  const timeSavedMinutes = estimateTimeSavedMinutes({
    outputTokens: BigInt(row.output_tokens),
    requestCount: BigInt(row.requests),
    activeDays: days.activeDays,
  });
  const peakActivity = peakActivityWindow(hourCounts);
  const last = user.showLive !== false && row.last_active ? new Date(row.last_active) : null;
  const live = deriveLiveStatus(last, now);
  return {
    stats: {
      period,
      timezone: user.timezone,
      totalTokens: days.totalTokens,
      estimatedCostUsd: null,
      topModel: row.top_model,
      topSource: row.top_source,
      streak: days.streak,
      timeSavedMinutes,
      peakActivity,
      milestone: selectProfileMilestone({
        totalTokens: days.allTokens,
        currentStreak: days.streak,
        timeSavedMinutes,
        activeDays30d: days.activeDays30d,
        distinctSources30d: row.sources,
        peakActivityStartHour: peakActivity?.startHour ?? null,
        peakActivityActiveDays30d: days.activeDays30d,
      }),
      sparkline: days.sparkline,
      generatedAt: instant,
    },
    now: {
      status:
        user.showLive === false
          ? 'private'
          : live === 'live'
            ? 'active'
            : live === 'inactive'
              ? 'offline'
              : 'idle',
      lastActiveAt: last?.toISOString() ?? null,
      currentSource: last ? row.last_source : null,
      currentModel: last ? row.last_model : null,
      todayTokens: days.todayTokens,
      todayEstimatedCostUsd: null,
      generatedAt: instant,
    },
  };
}

export async function getProfileStats(
  user: PublicProfileUser,
  period: string | null,
  now = new Date(),
) {
  return (await getProfileSnapshot(user, period, now)).stats;
}

export async function getProfileNow(user: PublicProfileUser, now = new Date()) {
  return (await getProfileSnapshot(user, '7d', now)).now;
}

export async function getProfileHeatmap(
  user: PublicProfileUser,
  year: number,
  now = new Date(),
): Promise<ProfileHeatmap> {
  const rows = await getDb().execute<{ date: string; totalTokens: string }>(sql`
    select (bucket_start at time zone ${user.timezone})::date::text as date, sum(total_tokens)::text as "totalTokens"
    from ${usageBuckets}
    where user_id=${user.id} and total_tokens>0 and bucket_start<=${now.toISOString()}
      and bucket_start >= (make_date(${year}::int,1,1)::timestamp at time zone ${user.timezone})
      and bucket_start < (make_date(${year + 1}::int,1,1)::timestamp at time zone ${user.timezone})
    group by 1 order by 1
  `);
  return {
    year,
    timezone: user.timezone,
    cells: rows.map(({ date, totalTokens }) => ({ date, totalTokens })),
    generatedAt: now.toISOString(),
  };
}
