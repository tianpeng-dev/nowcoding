import { describe, expect, it } from 'vitest';
import { calendarDays, calendarStart, localHourOfDay, toLocalDateKey } from '../src/heatmap';

describe('inclusive local calendar periods', () => {
  it.each([
    ['2026-12-17T04:40:18Z', 'Asia/Shanghai', '2026-12-10T16:00:00.000Z'],
    ['2026-03-12T16:00:00Z', 'America/New_York', '2026-03-06T05:00:00.000Z'],
    ['2026-11-06T20:00:00Z', 'America/New_York', '2026-10-31T04:00:00.000Z'],
    ['2026-01-02T01:00:00Z', 'Asia/Kathmandu', '2025-12-26T18:15:00.000Z'],
  ])('starts seven dates including %s in %s', (iso, zone, expected) => {
    const now = new Date(iso);
    const start = calendarStart(now, 7, zone);
    expect(start.toISOString()).toBe(expected);
    const days = calendarDays(now, 7, zone);
    expect(days).toHaveLength(7);
    expect(days.at(-1)).toBe(toLocalDateKey(now, zone));
    expect(days[0]).toBe(toLocalDateKey(start, zone));
    expect(days).not.toContain(toLocalDateKey(new Date(+start - 1), zone));
    expect(localHourOfDay(start, zone)).toBe(0);
  });
  it('handles midnight skipping and validates the count', () => {
    expect(calendarStart(new Date('2018-11-04T19:10Z'), 1, 'America/Sao_Paulo').toISOString()).toBe(
      '2018-11-04T03:00:00.000Z',
    );
    expect(() => calendarDays(new Date(), 0)).toThrow(RangeError);
  });
});
