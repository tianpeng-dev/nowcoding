import { expect, it } from 'vitest';
import { rankActivity } from '../lib/leaderboard-data';
import { summarizeDays } from '../lib/profile-data';
import { publishingChanges, publishingSchema } from '../lib/publishing';

const now = new Date('2026-12-17T04:40:18Z');
it('reconciles the seven daily values with the exact headline, including duplicate days and large integers', () => {
  const values = [135597546, 89033910, 154292867, 2969032, 9815621, 24387058, 449511693, 85379619];
  const rows = values.map((amount, i) => ({
    date: `2026-12-${10 + i}`,
    totalTokens: String(amount),
  }));
  const result = summarizeDays(rows, '7d', 'Asia/Shanghai', now);
  expect(result.totalTokens).toBe('815389800');
  expect(result.streak).toBe(8);
  expect(result.sparkline).toHaveLength(7);
  const more = summarizeDays(
    [
      ...rows,
      { date: '2026-12-17', totalTokens: '9007199254740993' },
      { date: '2026-12-18', totalTokens: '15' },
    ],
    '7d',
    'Asia/Shanghai',
    now,
  );
  expect(BigInt(more.totalTokens)).toBe(9007199254740993n + 815389800n);
  expect(more.sparkline.reduce((sum, row) => sum + BigInt(row.totalTokens), 0n)).toBe(
    BigInt(more.totalTokens),
  );
});
it('keeps moderation and leaderboard consent outside profile changes', () => {
  const settings = {
    paused: true,
    showLive: false,
    nowText: '  独立开发  ',
    cardStyle: 'paper',
    timezone: 'Asia/Shanghai',
  };
  const saved = publishingChanges(publishingSchema.parse(settings), now);
  expect(saved).toMatchObject({ profilePausedAt: now, showLive: false, nowText: '独立开发' });
  expect(saved).not.toHaveProperty('hiddenAt');
  for (const delta of [
    { hiddenAt: null },
    { joined: true },
    { nowText: 'a\nb' },
    { timezone: 'Invalid/Zone' },
    { cardStyle: 'missing' },
    { nowText: 'a'.repeat(81) },
  ]) {
    expect(publishingSchema.safeParse({ ...settings, ...delta }).success).toBe(false);
  }
});
it('respects local dates, scope and moderator exclusions in leaderboard data', () => {
  const row = {
    id: 'a',
    username: 'one',
    avatar: null,
    day: '2026-12-17',
    today: '2026-12-17',
    source: 'codex',
    family: 'gpt',
    tokens: '100',
    output: '5',
    requests: '8',
    seconds: '480',
    cost: '0',
    excluded: null,
  };
  const rows = [
    row,
    { ...row, day: '2026-12-11' },
    { ...row, day: '2026-12-10' },
    { ...row, id: 'b', excluded: ['7d/all/tokens'] },
  ];
  const query = { range: '7d', scope: 'all', metric: 'tokens' } as const;
  expect(rankActivity(rows, query).map((x) => x.score)).toEqual([200]);
  expect(rankActivity(rows, { ...query, scope: 'source:other' })).toHaveLength(0);
  expect(rankActivity(rows, { ...query, range: '30d' }).map((x) => x.score)).toEqual([300, 100]);
});
