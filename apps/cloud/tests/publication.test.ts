import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { exampleCard } from '@nowcoding/badge/example';
import { createDeviceToken, hashSecret } from '@nowcoding/cloud-core';
import { arenaConsents, devices, usageBuckets, usageSessions, users } from '@nowcoding/cloud-db';
import { type SQL, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { GET as readSettings, POST as writeSettings } from '../app/api/account/settings/route';
import { POST as ingest } from '../app/api/cloud/usage/ingest/route';
import { createCardCache } from '../lib/card-snapshot';
import { readLeaderboard } from '../lib/leaderboard-data';
import { loadLiveBuilderRows } from '../lib/now-feed';
import { summarizeUsageForOnboarding } from '../lib/onboarding-data';
import { renderProfileCard } from '../lib/profile-card';
import { getProfileHeatmap, getProfileSnapshot, getPublicProfileUser } from '../lib/profile-data';

const pg = new PGlite({ extensions: { pgcrypto } });
const database = drizzle(pg);
const db = Object.assign(Object.create(database), {
  execute: async (statement: SQL) => (await database.execute(statement)).rows,
});
vi.mock('@nowcoding/cloud-db', async (original) => ({
  ...(await original<typeof import('@nowcoding/cloud-db')>()),
  getDb: () => db,
}));
const account = '00000000-0000-4000-8000-000000000001';
const device = '00000000-0000-4000-8000-000000000002';
vi.mock('../lib/browser-session', () => ({
  GITHUB_IDENTITY_COOKIE: 'identity',
  getCurrentBrowserUserReadOnlyFromCookie: async (value?: string) =>
    value === 'local-owner' ? { user: { id: account } } : null,
}));
const settingsUrl = 'https://example.org/api/account/settings';
const token = createDeviceToken();
const settings = () =>
  readSettings(new NextRequest(settingsUrl, { headers: { authorization: `Bearer ${token}` } }));
const base = {
  showLive: true,
  paused: false,
  cardStyle: 'classic',
  nowText: '',
  timezone: 'Asia/Shanghai',
};
const write = (changes: object, owner = true) =>
  writeSettings(
    new NextRequest(settingsUrl, {
      method: 'POST',
      headers: {
        origin: 'https://example.org',
        cookie: owner ? 'identity=local-owner' : '',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ...base, ...changes }),
    }),
  );
const instant = new Date('2026-01-01T02:15:00Z');
const board = () => readLeaderboard({ range: '7d', metric: 'tokens', scope: 'all' }, instant);

beforeAll(async () => {
  const dir = new URL('../../../packages/cloud-db/drizzle/', import.meta.url);
  await pg.exec(
    'create role anon;create role authenticated;create table nowcoding_schema_migrations(filename text);',
  );
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()) {
    await pg.exec(await readFile(new URL(file, dir), 'utf8'));
  }
  await database.insert(users).values({ id: account, username: 'demo', timezone: 'Asia/Shanghai' });
  await database
    .insert(devices)
    .values({ id: device, userId: account, tokenHash: await hashSecret(token) });
}, 30000);
afterAll(async () => {
  await pg.close();
});

it('publishes only after sync and independently handles live status, pause, moderation and discovery', async () => {
  expect(await getPublicProfileUser('demo')).toBeNull();
  expect((await write({}, false)).status).toBe(401);
  expect((await write({ hiddenAt: null })).status).toBe(400);
  expect((await readSettings(new NextRequest(settingsUrl))).status).toBe(401);
  const empty = await settings();
  expect(empty.headers.get('cache-control')).toBe('no-store');
  expect(await empty.json()).toMatchObject({
    hasUsage: false,
    paused: false,
    timezone: 'Asia/Shanghai',
  });
  expect((await write({ nowText: '在做离线搜索' })).status).toBe(200);
  expect(await renderProfileCard('demo', null)).toContain('在做离线搜索');
  expect(await (await settings()).json()).toMatchObject({ hasUsage: false });
  expect((await write({ nowText: '' })).status).toBe(200);
  expect(await getPublicProfileUser('demo')).toBeNull();
  const bucket = (bucketStart: string, totalTokens: number) => ({
    source: 'codex',
    model: 'gpt-5',
    bucketStart,
    inputTokens: totalTokens - 10,
    outputTokens: 10,
    totalTokens,
  });
  const upload = () =>
    ingest(
      new NextRequest('https://example.org/api/cloud/usage/ingest', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          buckets: [
            bucket('2025-12-31T16:00:00Z', 76500),
            bucket('2025-12-31T15:00:00Z', 500),
            bucket('2025-12-25T15:00:00Z', 5000),
          ],
          sessions: [
            {
              source: 'codex',
              sessionHash: '1234567890abcdef',
              firstMessageAt: instant,
              lastMessageAt: instant,
              durationSeconds: 0,
              activeSeconds: 0,
              messageCount: 1,
              userMessageCount: 1,
              userPromptHours: Array(24).fill(0),
            },
          ],
        }),
      }),
    );
  // A failed session write must not leave a partially public profile behind.
  await pg.exec('alter table usage_sessions add constraint reject_batch check (message_count < 1)');
  await expect(upload()).rejects.toThrow();
  expect(await database.select().from(usageBuckets)).toHaveLength(0);
  expect(await getPublicProfileUser('demo')).toBeNull();
  await pg.exec('alter table usage_sessions drop constraint reject_batch');
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await upload();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ stored: { buckets: 3, sessions: 1 } });
  }
  expect(await database.select().from(usageSessions)).toHaveLength(1);
  expect(await database.select().from(usageBuckets)).toHaveLength(3);
  expect(await (await settings()).json()).toMatchObject({
    hasUsage: true,
    showLive: true,
    showCost: false,
  });
  const user = await getPublicProfileUser('demo');
  if (!user) throw new Error('Expected a published profile');
  const { stats, now } = await getProfileSnapshot(user, '7d', instant);
  expect(stats.totalTokens).toBe('77000');
  expect(now).toMatchObject({ status: 'active', todayTokens: '76500', currentSource: 'codex' });
  expect((await getProfileHeatmap(user, 2026, instant)).cells).toEqual([
    { date: '2026-01-01', totalTokens: '76500' },
  ]);
  expect(
    await summarizeUsageForOnboarding(db, account, new Date('2026-04-15T00:00Z'), base.timezone),
  ).toMatchObject({ hasUsage: true, totalTokens7d: 0 });
  expect((await board()).entries).toHaveLength(0);
  expect(await loadLiveBuilderRows(instant)).toHaveLength(0);
  await database.insert(arenaConsents).values({ userId: account, joined: true });
  expect((await board()).entries).toHaveLength(1);
  expect(await loadLiveBuilderRows(instant)).toHaveLength(1);
  expect((await write({ nowText: '新近况', cardStyle: 'paper', showLive: false })).status).toBe(
    200,
  );
  const updated = await getPublicProfileUser('demo');
  if (!updated) throw new Error('Expected a public note');
  expect((await getProfileSnapshot(updated, '7d', instant)).now).toMatchObject({
    status: 'private',
    lastActiveAt: null,
    currentSource: null,
    currentModel: null,
  });
  expect(await loadLiveBuilderRows(instant)).toHaveLength(0);
  expect(await renderProfileCard('demo', null)).toContain('新近况');
  expect(await renderProfileCard('demo', null)).toContain('FIELD NOTES');
  expect((await write({ paused: true })).status).toBe(200);
  expect(await (await settings()).json()).toMatchObject({ paused: true, showLive: false });
  expect(await renderProfileCard('demo', null)).toBeNull();
  expect(await renderProfileCard('demo', 'blueprint', true)).toBeNull();
  expect((await board()).entries).toHaveLength(0);
  await write({ paused: false });
  expect((await board()).entries).toHaveLength(1);
  await database
    .update(arenaConsents)
    .set({ joined: false })
    .where(eq(arenaConsents.userId, account));
  expect((await board()).entries).toHaveLength(0);
  await database.update(users).set({ hiddenAt: sql`now()` }).where(eq(users.id, account));
  await write({ paused: false });
  expect(await getPublicProfileUser('demo')).toBeNull();
}, 20000);

it('shares a short aggregate only after a visibility check, invalidates on revision and drops stale presence', async () => {
  const snapshot = createCardCache();
  const user = {
    id: account,
    username: 'demo',
    displayName: null,
    avatarUrl: null,
    timezone: 'UTC',
    revision: '1',
  };
  const at = new Date('2026-12-17T10:40:00Z');
  const load = vi.fn(async () => exampleCard);
  await Promise.all([snapshot('demo', user, load, at), snapshot('demo', user, load, at)]);
  await snapshot('demo', user, load, new Date(+at + 20_000));
  expect(load).toHaveBeenCalledTimes(1);
  const broken = vi.fn(async () => {
    throw new Error('unavailable');
  });
  expect(await snapshot('demo', user, broken, new Date(+at + 45_000))).toMatchObject({
    status: 'private',
    lastActiveAt: null,
    source: null,
  });
  await expect(snapshot('demo', user, broken, new Date(+at + 310_000))).rejects.toThrow(
    'unavailable',
  );
  await expect(snapshot('demo', { ...user, revision: '2' }, broken, at)).rejects.toThrow(
    'unavailable',
  );
  expect(await snapshot('demo', null, load, at)).toBeNull();
  await expect(snapshot('demo', user, broken, at)).rejects.toThrow('unavailable');
});
