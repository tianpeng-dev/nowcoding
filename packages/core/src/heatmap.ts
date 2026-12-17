import type { HeatmapCell } from './schemas';

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapDayAggregate {
  tokens: number;
  estimatedCostUsd: number | null;
}

export function heatmapLevel(tokens: number): HeatmapLevel {
  if (!Number.isFinite(tokens) || tokens < 0) {
    throw new RangeError('Heatmap token value must be a non-negative finite number');
  }
  if (tokens <= 0) return 0;
  if (tokens < 50_000) return 1;
  if (tokens < 250_000) return 2;
  if (tokens < 1_000_000) return 3;
  return 4;
}

const localFormatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timezone: string, hour: boolean) {
  const key = timezone + (hour ? '/hour' : '/date');
  let format = localFormatters.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      ...(hour
        ? ({ hour: '2-digit', hourCycle: 'h23' } as const)
        : ({ year: 'numeric', month: '2-digit', day: '2-digit' } as const)),
    });
    if (localFormatters.size >= 128) localFormatters.clear();
    localFormatters.set(key, format);
  }
  return format;
}

export function toLocalDateKey(date: Date, timezone = 'UTC'): string {
  const parts = formatter(timezone, false).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function localHourOfDay(date: Date, timezone = 'UTC'): number {
  return Number(formatter(timezone, true).format(date));
}

const DAY_MS = 86_400_000;

// Shift calendar labels in UTC, never elapsed hours in the user's time zone.
export function calendarDays(now: Date, count: number, timezone = 'UTC'): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 366)
    throw new RangeError('Invalid day count');
  const end = Date.parse(`${toLocalDateKey(now, timezone)}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) =>
    new Date(end - (count - i - 1) * DAY_MS).toISOString().slice(0, 10),
  );
}

export function calendarStart(now: Date, count: number, timezone = 'UTC'): Date {
  const target = calendarDays(now, count, timezone)[0] as string;
  const midnight = Date.parse(`${target}T00:00:00Z`);
  if (timezone === 'UTC') return new Date(midnight);
  // Find the first instant of the local date, also on DST transitions that skip midnight.
  let low = midnight - DAY_MS;
  let high = midnight + DAY_MS;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (toLocalDateKey(new Date(middle), timezone) < target) low = middle + 1;
    else high = middle;
  }
  return new Date(low);
}

export function buildYearHeatmapCells(
  year: number,
  aggregates: Map<string, HeatmapDayAggregate>,
): HeatmapCell[] {
  if (!Number.isInteger(year) || year < 1970 || year > 9999) {
    throw new RangeError('Heatmap year must be an integer between 1970 and 9999');
  }

  const cells: HeatmapCell[] = [];
  const cursor = new Date(Date.UTC(year, 0, 1));
  while (cursor.getUTCFullYear() === year) {
    const date = cursor.toISOString().slice(0, 10);
    const aggregate = aggregates.get(date);
    const tokens = aggregate?.tokens ?? 0;
    cells.push({
      date,
      tokens,
      estimatedCostUsd: aggregate?.estimatedCostUsd ?? null,
      level: heatmapLevel(tokens),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return cells;
}
