import type { MessageRecord } from '@nowcoding/core';
import { describe, expect, it } from 'vitest';
import { summarizeActivity } from '../src/activity';

const at = new Date('2026-12-17T04:40:18Z');
function record(iso: string, model = 'unlisted', tokens = 100): MessageRecord {
  return {
    timestamp: new Date(iso),
    source: 'codex',
    project: 'private',
    model,
    inputTokens: tokens,
    outputTokens: 0,
  };
}

describe('local activity', () => {
  it('uses exactly the inclusive local dates, excludes future events, and never infers cost for unknown models', () => {
    const result = summarizeActivity(
      [
        record('2026-12-10T15:59:59Z'),
        record('2026-12-10T16:00:00Z'),
        record('2026-12-17T04:40:18Z'),
        record('2026-12-17T04:40:19Z'),
      ],
      '7d',
      at,
      'Asia/Shanghai',
    );
    expect(result.days.map((x) => x.tokens)).toEqual(['100', '0', '0', '0', '0', '0', '100']);
    expect(result).toMatchObject({
      totalTokens: '200',
      costUsd: null,
      pricedPercent: 0,
      status: 'live',
      activeDays: 2,
      streak: 1,
    });
    expect(JSON.stringify(result)).not.toContain('private');
  });
  it('distinguishes partial coverage from a bill and preserves a streak outside today', () => {
    const result = summarizeActivity(
      [
        record('2026-12-16T04:40:18Z'),
        record(at.toISOString(), 'claude-opus-4.7', 300),
        record(at.toISOString()),
      ],
      'today',
      at,
      'Asia/Shanghai',
    );
    expect(result).toMatchObject({
      pricedPercent: 75,
      unpricedTokens: '100',
      totalTokens: '400',
      streak: 2,
    });
    expect(result.costUsd).toBeGreaterThan(0);
  });
  it('shows an empty local preview without guessed activity', () => {
    expect(summarizeActivity([], '30d', at, 'UTC')).toMatchObject({
      totalTokens: '0',
      costUsd: null,
      pricedPercent: null,
      lastActiveAt: null,
      status: 'inactive',
      activeDays: 0,
      streak: 0,
    });
  });
});
