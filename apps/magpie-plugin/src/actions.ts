import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { PROJECT_REPOSITORY, cardLinks } from '@nowcoding/badge';
import { resolveStyle } from '@nowcoding/badge/card';
import { activityPeriods, localActivity } from '@nowcoding/collector/activity';
import { type ServerSettings, fetchServerSettings } from '@nowcoding/collector/api';
import { availableSources } from '@nowcoding/collector/collect';
import {
  CONFIG_DIR,
  loadConfig,
  loadSyncCache,
  normalizeConfig,
  saveConfig,
  writePrivateJson,
} from '@nowcoding/collector/config';
import { beginLogin, pollLogin } from '@nowcoding/collector/device';
import { syncTarget, synchronize, withDeviceLock } from '@nowcoding/collector/sync';
import { isApiToken } from '@nowcoding/collector/token';
import { CLOUD_DEFAULT_ENDPOINT } from '@nowcoding/core/cloud';
import { UsageFileCache } from '@nowcoding/parsers';
import { z } from 'zod';
import { localPreview, publishedCard } from './preview';

const preferences = path.join(CONFIG_DIR, 'magpie.json');
// A public note is enough to show a profile. Never infer consent to sync usage from it.
function hasPublicProfile(settings?: ServerSettings | null) {
  return !!settings && !settings.paused && !!(settings.hasUsage || settings.nowText?.trim());
}
const selection = z
  .array(z.string().refine((s) => availableSources.some((item) => item.source === s)))
  .max(availableSources.length);
async function selectedSources(): Promise<string[]> {
  try {
    return selection.parse(JSON.parse(await readFile(preferences, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}
function validEndpoint(value: string) {
  const url = new URL(value);
  if (
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
    ) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('请输入 HTTPS 服务地址或本机 HTTP 地址。');
  return url.href.replace(/\/$/, '');
}
const runFile = promisify(execFile);
async function openUrl(value: string) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid browser URL');
  if (process.platform === 'darwin') await runFile('open', [url.href]);
  else if (process.platform === 'win32')
    await runFile('rundll32', ['url.dll,FileProtocolHandler', url.href]);
  else await runFile('xdg-open', [url.href]);
}

export function createActions() {
  const usageCache = new UsageFileCache();
  let connected: { device: string; settings: ServerSettings } | null = null;
  let autoKey: string | null = null;
  let login: { pollToken: string; sources: string[]; expires: number } | undefined;
  return async (action: string, body: unknown) => {
    const config = await loadConfig();
    const sources = config?.selectedSources ?? (await selectedSources());
    const base = config && validEndpoint(config.endpoint);
    const profile =
      base &&
      (config?.mode === 'cloud'
        ? config.cloud.username
          ? `${base}/u/${encodeURIComponent(config.cloud.username)}`
          : null
        : base);
    const device = config ? syncTarget(config) : '';
    if (connected?.device !== device) connected = null;
    const syncKey = JSON.stringify([device, sources]);
    const settings = connected?.settings;
    switch (action) {
      case 'state': {
        const cache = await loadSyncCache();
        return {
          availableSources,
          sources,
          device: config && {
            endpoint: base,
            mode: config.mode,
            username: config.cloud.username,
            deviceId: config.cloud.deviceId,
          },
          profile,
          lastSync: cache.lastSuccessTarget === device ? cache.lastSyncedAt : null,
          lastError: cache.lastErrorTarget === device && !!cache.lastError,
          autoSync: !!autoKey && autoKey === syncKey,
          pendingLogin: !!login && login.expires > Date.now(),
        };
      }
      case 'connection': {
        if (!config || config.mode !== 'cloud') return null;
        const result = await fetchServerSettings(config);
        connected = result ? { device, settings: result } : null;
        if (result?.paused || !result?.hasUsage) autoKey = null;
        return result && { ...result, hasPublicProfile: hasPublicProfile(result) };
      }
      case 'auto-sync': {
        if (
          !config ||
          !sources.length ||
          settings?.paused ||
          (config.mode === 'cloud' && !settings?.hasUsage)
        )
          throw new Error('请先选择工具并连接已公开的设备。');
        autoKey = z.boolean().parse(body) ? syncKey : null;
        return { enabled: !!autoKey };
      }
      case 'preview':
        return localPreview(sources, config?.cloud.username, settings, usageCache);
      case 'published': {
        if (!profile || (config?.mode === 'cloud' && !hasPublicProfile(settings)))
          return { available: false };
        return publishedCard(profile, body);
      }
      case 'sources': {
        const selected = [...new Set(selection.parse(body))];
        await withDeviceLock(async () => {
          const current = await loadConfig();
          await writePrivateJson(preferences, selected);
          if (current) await saveConfig({ ...current, selectedSources: selected });
        });
        autoKey = null;
        login = undefined;
        usageCache.clear();
        return { sources: selected };
      }
      case 'activity':
        return localActivity(
          sources,
          z
            .enum(activityPeriods)
            .optional()
            .parse(body ?? undefined),
          new Date(),
          settings?.timezone,
        );
      case 'sync': {
        if (!sources.length) throw new Error('请先选择编码工具。');
        const automatic = z.object({ automatic: z.boolean() }).nullish().parse(body)?.automatic;
        if (automatic && (autoKey !== syncKey || settings?.paused))
          throw new Error('自动同步已停止。');
        if (!config || (login && login.expires > Date.now())) throw new Error('请先完成设备连接。');
        if (config.mode === 'cloud' && !settings) throw new Error('请先刷新设备的公开设置。');
        const result = await synchronize({
          sources,
          strict: true,
          automatic,
          expectedTarget: device,
          usageCache,
        });
        return { buckets: result.buckets, sessions: result.sessions };
      }
      case 'self-host': {
        const { endpoint, token } = z
          .object({ endpoint: z.string().min(1), token: z.string().refine(isApiToken) })
          .parse(body);
        if (!sources.length) throw new Error('请先选择编码工具。');
        const next = normalizeConfig({
          endpoint: validEndpoint(endpoint),
          apiToken: token,
          selectedSources: sources,
        });
        await fetchServerSettings(next);
        await withDeviceLock(() => saveConfig(next));
        autoKey = null;
        connected = null;
        login = undefined;
        return { connected: true };
      }
      case 'login': {
        if (!sources.length) throw new Error('请先选择编码工具。');
        const { arena } = z.object({ arena: z.boolean() }).parse(body);
        const started = await beginLogin(CLOUD_DEFAULT_ENDPOINT, 'NowCoding for Magpie', arena);
        if (new URL(started.verificationUrl).origin !== CLOUD_DEFAULT_ENDPOINT)
          throw new Error('Unexpected verification origin');
        const expires = Date.parse(started.expiresAt ?? '');
        login = {
          pollToken: started.pollToken,
          sources,
          expires: Number.isFinite(expires) ? expires : Date.now() + 600000,
        };
        autoKey = null;
        try {
          await openUrl(started.verificationUrl);
        } catch {
          login = undefined;
          throw new Error('无法打开浏览器，请重试。');
        }
        return { pending: true };
      }
      case 'cancel-login':
        login = undefined;
        return { pending: false };
      case 'poll': {
        return withDeviceLock(async () => {
          if (!login || Date.now() >= login.expires)
            throw new Error('设备授权已过期，请重新登录。');
          const pending = login;
          const next = await pollLogin(
            CLOUD_DEFAULT_ENDPOINT,
            pending.pollToken,
            await loadConfig(),
          );
          if (pending !== login) throw new Error('已取消设备授权。');
          if (!next) return { pending: true };
          if (new URL(next.endpoint).origin !== CLOUD_DEFAULT_ENDPOINT)
            throw new Error('Unexpected device endpoint');
          await saveConfig({ ...next, selectedSources: pending.sources });
          login = undefined;
          return { pending: false };
        });
      }
      case 'open': {
        const payload = z
          .object({
            target: z.enum(['profile', 'settings', 'card', 'png', 'styles', 'devices', 'repo']),
            style: z.string().optional(),
          })
          .parse(typeof body === 'string' ? { target: body } : body);
        const style = resolveStyle(payload.style, settings?.cardStyle);
        const target = payload.target;
        if (target === 'repo') {
          await openUrl(PROJECT_REPOSITORY);
          return { opened: true };
        }
        if (target === 'styles') {
          const url = new URL('/zh-CN/cards', CLOUD_DEFAULT_ENDPOINT);
          if (config?.cloud.username) url.searchParams.set('user', config.cloud.username);
          await openUrl(url.href);
          return { opened: true };
        }
        if (!base || !profile) throw new Error('请先连接设备。');
        if ((target === 'settings' || target === 'devices') && config?.mode !== 'cloud')
          throw new Error('需要 Cloud 账号。');
        const urls = {
          ...cardLinks(profile, style),
          settings: `${base}/zh-CN/account/settings?style=${style}`,
          devices: `${base}/zh-CN/account/devices`,
        };
        await openUrl(urls[target]);
        return { opened: true };
      }
      default:
        throw new Error('Unknown action');
    }
  };
}
