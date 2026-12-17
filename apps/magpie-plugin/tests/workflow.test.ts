import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const open = vi.hoisted(() =>
  vi.fn((_cmd: string, _args: string[], done: (e: null) => void) => done(null)),
);
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  execFile: open,
}));
let home: string;
beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  home = await mkdtemp(join(tmpdir(), 'nowcoding-plugin-'));
  vi.stubEnv('NOWCODING_CONFIG_DIR', join(home, 'config'));
  vi.stubEnv('NOWCODING_SOURCE_HOME', home);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(home, { recursive: true, force: true });
});

async function sample() {
  const parent = join(home, '.codex', 'sessions');
  await mkdir(parent, { recursive: true });
  const path = join(parent, 'rollout.jsonl');
  const usage = {
    input_tokens: 75000,
    output_tokens: 1500,
    cached_input_tokens: 1000,
    reasoning_output_tokens: 800,
  };
  const notification = {
    type: 'event_msg',
    timestamp: new Date().toISOString(),
    payload: {
      type: 'token_count',
      info: { last_token_usage: usage, total_token_usage: usage },
    },
  };
  await writeFile(
    path,
    `${[
      { type: 'session_meta', payload: { id: 'local-sample', cwd: '/local/private' } },
      { type: 'turn_context', payload: { model: 'unpriced-example' } },
      notification,
      notification,
    ]
      .map((line) => JSON.stringify(line))
      .join('\n')}\n`,
  );
}

function service() {
  const token = `nc_dev_${'a'.repeat(43)}`;
  const prefs = {
    hasUsage: false,
    showLive: true,
    paused: false,
    timezone: 'Asia/Shanghai',
    cardStyle: 'paper',
    nowText: 'A public note',
  };
  let pending = true;
  let writes = 0;
  const mock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path === '/api/auth/cli/start') {
      expect(JSON.parse(String(init?.body))).toEqual({
        deviceName: 'NowCoding for Magpie',
        joinArena: false,
      });
      return Response.json({
        verificationUrl: 'https://nowcoding.cc/login/device',
        pollToken: 'test-poll',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      });
    }
    if (path === '/api/auth/cli/poll') {
      if (pending) {
        pending = false;
        return Response.json({ status: 'pending' });
      }
      return Response.json({
        status: 'complete',
        username: 'demo',
        deviceId: 'local',
        deviceToken: token,
      });
    }
    if (path === '/api/account/settings') return Response.json(prefs);
    if (path === '/api/cloud/usage/ingest') {
      writes++;
      prefs.hasUsage = true;
      return Response.json({ stored: { buckets: 1, sessions: 1 } });
    }
    if (path === '/u/demo/card.svg')
      return new Response('<svg><title>published</title></svg>', {
        headers: { 'Content-Type': 'image/svg+xml' },
      });
    if (path === '/api/usage/settings') return Response.json({ showCost: true });
    throw new Error('unexpected network call');
  });
  vi.stubGlobal('fetch', mock);
  return { prefs, mock, token, uploads: () => writes };
}

describe('Magpie release flow', () => {
  it('shares a note without treating it as permission to publish local usage', async () => {
    const { createActions } = await import('../src/actions');
    const action = createActions();
    const { prefs, uploads } = service();
    await action('sources', ['codex']);
    await action('login', { arena: false });
    await action('poll', null);
    await action('poll', null);
    expect(await action('connection', null)).toMatchObject({
      hasUsage: false,
      hasPublicProfile: true,
    });
    expect(await action('published', 'paper')).toMatchObject({ available: true });
    await expect(action('auto-sync', true)).rejects.toThrow();
    expect(uploads()).toBe(0);
    prefs.paused = true;
    expect(await action('connection', null)).toMatchObject({ hasPublicProfile: false });
    expect(await action('published', 'paper')).toEqual({ available: false });
    prefs.paused = false;
    prefs.nowText = '';
    expect(await action('connection', null)).toMatchObject({ hasPublicProfile: false });
    expect(await action('published', 'paper')).toEqual({ available: false });
  });
  it('starts local-only, connects without uploading, and copies only a published SVG', async () => {
    const { createActions } = await import('../src/actions');
    const action = createActions();
    await sample();
    const { prefs, mock, token, uploads } = service();
    prefs.nowText = '';
    expect(await action('state', null)).toMatchObject({
      sources: [],
      profile: null,
      autoSync: false,
    });
    await expect(action('login', { arena: false })).rejects.toThrow('选择');
    await expect(action('sources', ['not-installed'])).rejects.toThrow();
    await action('sources', ['codex', 'codex']);
    const preview = await action('preview', null);
    expect(preview).toMatchObject({
      activity: { today: { totalTokens: '76500', costUsd: null, activeDays: 1 } },
    });
    expect(JSON.stringify(preview)).not.toContain('/local/private');
    expect(mock).not.toHaveBeenCalled();
    await action('login', { arena: false });
    expect(open).toHaveBeenCalledOnce();
    expect(await action('poll', null)).toEqual({ pending: true });
    expect(await action('poll', null)).toEqual({ pending: false });
    expect(JSON.stringify(await action('state', null))).not.toContain(token);
    expect(await action('connection', null)).toMatchObject({ hasUsage: false });
    expect(await action('preview', null)).toMatchObject({ defaultStyle: 'paper' });
    expect(uploads()).toBe(0);
    await expect(action('auto-sync', true)).rejects.toThrow();
    expect(await action('sync', { automatic: false })).toMatchObject({ buckets: 1, sessions: 1 });
    await action('connection', null);
    await expect(action('published', 'blueprint')).resolves.toMatchObject({
      available: true,
      profile: 'https://nowcoding.cc/u/demo?style=blueprint',
      markdown:
        '[![NowCoding activity](https://nowcoding.cc/u/demo/card.svg?style=blueprint)](https://github.com/tianpeng-dev/nowcoding)',
    });
    await action('auto-sync', true);
    await expect(action('sync', { automatic: true })).resolves.toMatchObject({
      buckets: 0,
      sessions: 0,
    });
    expect(uploads()).toBe(1);
    prefs.paused = true;
    await expect(action('sync', { automatic: true })).rejects.toThrow('暂停');
    await action('connection', null);
    expect(await action('published', 'classic')).toEqual({ available: false });
    expect(await action('state', null)).toMatchObject({ autoSync: false });
    await action('self-host', {
      endpoint: 'https://example.org',
      token: `nc_live_${'a'.repeat(32)}`,
    });
    expect(await action('state', null)).toMatchObject({
      profile: 'https://example.org',
      lastSync: null,
      autoSync: false,
      lastError: false,
    });
    expect(uploads()).toBe(1);
  });
  it('invalidates consent when tools change or authorization is cancelled', async () => {
    const { createActions } = await import('../src/actions');
    const action = createActions();
    service();
    await action('sources', ['codex']);
    await action('login', { arena: false });
    await action('cancel-login', null);
    await expect(action('poll', null)).rejects.toThrow('过期');
    await action('login', { arena: false });
    await action('sources', ['claude-code']);
    expect(await action('state', null)).toMatchObject({
      pendingLogin: false,
      sources: ['claude-code'],
    });
    expect(await action('published', 'classic')).toEqual({ available: false });
    await expect(
      action('self-host', { endpoint: 'http://example.org', token: `nc_live_${'a'.repeat(32)}` }),
    ).rejects.toThrow('HTTPS');
  });
  it('keeps unavailable public images out of sharing controls', async () => {
    const { publishedCard } = await import('../src/preview');
    const mock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Not found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response('Login page', { headers: { 'Content-Type': 'text/html' } }),
      )
      .mockResolvedValueOnce(
        new Response('Not an image', { headers: { 'Content-Type': 'image/svg+xml' } }),
      );
    vi.stubGlobal('fetch', mock);
    const profile = 'https://nowcoding.cc/u/demo';
    expect(await publishedCard(profile, 'paper')).toEqual({ available: false });
    await expect(publishedCard(profile, 'paper')).rejects.toThrow('读取');
    await expect(publishedCard(profile, 'paper')).rejects.toThrow('格式');
  });
  it('boots the loopback service and exposes the current version, page and controls', async () => {
    const { start } = await import('../src');
    const { version } = await import('../package.json');
    const socket = createServer();
    await new Promise<void>((done) => socket.listen(0, '127.0.0.1', done));
    const addr = socket.address();
    if (!addr || typeof addr === 'string') throw new Error('missing test port');
    await new Promise<void>((done) => socket.close(() => done()));
    const server = await start(addr.port);
    const base = `http://127.0.0.1:${addr.port}`;
    try {
      expect(await (await fetch(`${base}/health`)).text()).toBe(`magpie-nowcoding/${version}`);
      const page = await fetch(base);
      expect(page.headers.get('Content-Security-Policy')).toContain('img-src data:');
      const html = await page.text();
      expect(html).not.toContain('__PAGE_TOKEN__');
      expect(html).toContain('预览我的卡片');
      expect(html).toContain('复制 GitHub 代码');
      const script = await readFile(new URL('../ui/app.js', import.meta.url), 'utf8');
      // The Magpie frame is sandboxed with allow-scripts, without allow-forms.
      expect(html).not.toContain('type="submit"');
      for (const id of ['save-sources', 'connect-server']) {
        expect(html).toMatch(new RegExp(`<button(?=[^>]*id="${id}")(?=[^>]*type="button")`));
        expect(script).toContain(`on('${id}',`);
      }
      for (const [, id] of script.matchAll(/(?:el|on)\(['"]([\w-]+)['"]/g)) {
        expect(html).toContain(`id="${id}"`);
      }
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});
