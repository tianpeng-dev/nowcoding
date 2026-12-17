import {
  type MessageRecord,
  calendarDays,
  computeStreakFromLocalDays,
  deriveLiveStatus,
  estimateCostUsdDetailed,
  toLocalDateKey,
} from '@nowcoding/core';
import { readUsageRecords } from './collect';

export const activityPeriods = ['today', '7d', '30d'] as const;
export type ActivityPeriod = (typeof activityPeriods)[number];

export function summarizeActivity(
  records: readonly MessageRecord[],
  period: ActivityPeriod,
  now: Date,
  timezone: string,
) {
  const count = { today: 1, '7d': 7, '30d': 30 }[period];
  const days = calendarDays(now, count, timezone).map((day) => ({ day, tokens: 0n }));
  const byDay = new Map(days.map((day) => [day.day, day]));
  const models = new Map<string, bigint>();
  const totals = { input: 0n, cached: 0n, output: 0n, reasoning: 0n };
  const activeDates = new Set<string>();
  let last: MessageRecord | null = null;
  let costUsd = 0;
  let unpricedTokens = 0n;
  for (const row of records) {
    if (row.timestamp > now || !Number.isFinite(+row.timestamp)) continue;
    const input = BigInt(row.inputTokens);
    const cached = BigInt(row.cachedInputTokens ?? 0);
    const output = BigInt(row.outputTokens);
    const reasoning = BigInt(row.reasoningOutputTokens ?? 0);
    const tokens = input + cached + output + reasoning;
    if (tokens <= 0n) continue;
    if (!last || last.timestamp < row.timestamp) last = row;
    const key = toLocalDateKey(row.timestamp, timezone);
    activeDates.add(key);
    const day = byDay.get(key);
    if (!day) continue;
    day.tokens += tokens;
    totals.input += input;
    totals.cached += cached;
    totals.output += output;
    totals.reasoning += reasoning;
    models.set(row.model, (models.get(row.model) ?? 0n) + tokens);
    const estimate = estimateCostUsdDetailed(row);
    if (estimate.matchedModel) costUsd += estimate.costUsd;
    else unpricedTokens += tokens;
  }
  const total = days.reduce((sum, day) => sum + day.tokens, 0n);
  const priced = total - unpricedTokens;
  return {
    days: days.map(({ day, tokens }) => ({ day, tokens: tokens.toString() })),
    models: [...models]
      .sort((a, b) => (a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] > b[1] ? -1 : 1))
      .map(([name, tokens]) => [name, tokens.toString()] as const),
    totalTokens: total.toString(),
    inputTokens: totals.input.toString(),
    cachedInputTokens: totals.cached.toString(),
    outputTokens: totals.output.toString(),
    reasoningTokens: totals.reasoning.toString(),
    costUsd: priced > 0n ? costUsd : null,
    pricedPercent: total ? Number((priced * 1000n) / total) / 10 : null,
    unpricedTokens: unpricedTokens.toString(),
    activeDays: days.filter((d) => d.tokens > 0n).length,
    streak: computeStreakFromLocalDays(activeDates, toLocalDateKey(now, timezone)).current,
    lastActiveAt: last?.timestamp.toISOString() ?? null,
    lastSource: last?.source ?? null,
    status: deriveLiveStatus(last?.timestamp ?? null, now),
    timezone,
    asOf: now.toISOString(),
  };
}

export async function localActivity(
  sources: string[],
  period: ActivityPeriod = '7d',
  now = new Date(),
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const { records, errors } = await readUsageRecords(sources);
  return { ...summarizeActivity(records, period, now, timezone), errors };
}
