import { cardLinks, formatCompactTokenTotal, readmeCardMarkdown } from '@nowcoding/badge';
import { cardStyles, renderShareCard, resolveStyle } from '@nowcoding/badge/card';
import { summarizeActivity } from '@nowcoding/collector/activity';
import type { ServerSettings } from '@nowcoding/collector/api';
import { readUsageRecords } from '@nowcoding/collector/collect';
import type { UsageFileCache } from '@nowcoding/parsers';

export async function localPreview(
  sources: string[],
  username?: string | null,
  settings?: ServerSettings | null,
  usageCache?: UsageFileCache,
) {
  const { records, errors } = await readUsageRecords(sources, false, undefined, usageCache);
  const now = new Date();
  const zone = settings?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const week = summarizeActivity(records, '7d', now, zone);
  const cards = cardStyles.map(({ id, name }) => {
    const svg = renderShareCard(
      {
        name: settings?.displayName || username || '我的编程名片',
        username,
        message: settings?.nowText,
        source: week.lastSource,
        model: week.models[0]?.[0],
        status: settings?.showLive === false ? 'private' : week.status,
        lastActiveAt: week.lastActiveAt,
        asOf: week.asOf,
        timezone: zone,
        days: week.days.map((d) => ({ date: d.day, totalTokens: d.tokens })),
        tokens: formatCompactTokenTotal(week.totalTokens),
        streak: week.streak,
      },
      id,
    );
    return { id, name: name['zh-CN'], src: svgData(svg) };
  });
  return {
    cards,
    defaultStyle: resolveStyle(settings?.cardStyle),
    errors: [...new Set(errors.map((e) => e.source))],
    activity: {
      today: summarizeActivity(records, 'today', now, zone),
      '7d': week,
      '30d': summarizeActivity(records, '30d', now, zone),
    },
  };
}

function svgData(svg: string) {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export async function publishedCard(profile: string, style: unknown) {
  const links = cardLinks(profile, resolveStyle(style));
  const response = await fetch(links.card, {
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
    headers: { 'Cache-Control': 'no-cache' },
  });
  if (response.status === 404) return { available: false };
  if (!response.ok || !response.headers.get('content-type')?.includes('image/svg+xml'))
    throw new Error('暂时无法读取公开卡片，请稍后重试。');
  const svg = await response.text();
  if (!svg.includes('<svg') || Buffer.byteLength(svg) > 250000)
    throw new Error('公开卡片格式不正确。');
  return { available: true, src: svgData(svg), ...links, markdown: readmeCardMarkdown(links.card) };
}
