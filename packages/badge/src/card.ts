import {
  CARD_HEIGHT,
  CARD_WIDTH,
  SOCIAL_HEIGHT,
  SOCIAL_WIDTH,
  escapeSvgText as esc,
  repositorySvgLink,
} from './index';
import { cardTemplates, getCardTemplate } from './templates';

export const cardStyles = [
  {
    id: 'classic',
    name: { en: 'Now', 'zh-CN': '此刻' },
    description: {
      en: 'A personal note and seven days of activity in forest green.',
      'zh-CN': '用一句近况和七天节奏介绍自己。',
    },
    author: 'tianpeng-dev',
    license: 'MIT',
  },
  ...cardTemplates,
];

export type CardData = {
  name: string;
  username?: string | null;
  message?: string | null;
  source?: string | null;
  model?: string | null;
  status: 'live' | 'recent' | 'idle' | 'inactive' | 'private';
  lastActiveAt?: string | null;
  asOf: string;
  timezone: string;
  days: { date: string; totalTokens: string }[];
  streak: number;
  tokens: string;
  period?: string;
  theme?: 'dark' | 'light';
};

export function resolveStyle(requested: unknown, preferred = 'classic') {
  const valid = (value: unknown) => cardStyles.some((s) => s.id === value);
  return typeof requested === 'string' && valid(requested)
    ? requested
    : valid(preferred)
      ? preferred
      : 'classic';
}

const tools: Record<string, string> = {
  codex: 'Codex',
  'claude-code': 'Claude Code',
  claude: 'Claude',
  opencode: 'OpenCode',
  cursor: 'Cursor',
  'gemini-cli': 'Gemini CLI',
  copilot: 'Copilot',
  'github-copilot': 'GitHub Copilot',
};
export function sourceName(source?: string | null) {
  if (!source) return '';
  return tools[source] ?? source.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

function units(character: string) {
  if ((character.codePointAt(0) ?? 0) > 0x24f) return 1;
  if (/[iIl1.,' :!|]/.test(character)) return 0.32;
  if (/[MWQw@m]/.test(character)) return 0.9;
  return /[A-Z]/.test(character) ? 0.74 : 0.59;
}

export function fitText(value: string, max: number) {
  let width = 0;
  const clean = value.trim().replace(/\s+/g, ' ');
  const chars = Array.from(clean);
  for (let i = 0; i < chars.length; i++) {
    width += units(chars[i] ?? '');
    if (width > max)
      return `${chars
        .slice(0, Math.max(0, i - 1))
        .join('')
        .trimEnd()}…`;
  }
  return clean;
}

function wrapNote(value: string, max: number) {
  const text = value.trim().replace(/\s+/g, ' ');
  const first = fitText(text, max);
  if (first === text) return [first];
  const cropped = first.slice(0, -1);
  const space = cropped.lastIndexOf(' ');
  const line = space > cropped.length * 0.6 ? cropped.slice(0, space) : cropped;
  return [line, fitText(text.slice(line.length), max)];
}

export function presenceLabel(data: CardData) {
  if (data.status === 'private') return '';
  if (data.status === 'live') return 'Coding now';
  if (!data.lastActiveAt) return '';
  const date = new Date(data.lastActiveAt);
  const age = Math.max(0, Date.parse(data.asOf) - date.getTime());
  if (age < 3_600_000) return `Active ${Math.max(1, Math.floor(age / 60_000))}m ago`;
  if (age < 86_400_000) return `Active ${Math.floor(age / 3_600_000)}h ago`;
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: data.timezone,
    ...(age > 300 * 86_400_000 ? { year: 'numeric' as const } : {}),
  }).format(date);
  return `Last active ${label}`;
}

const light = {
  bg: '#fafbf7',
  ink: '#142f26',
  muted: '#51695f',
  rule: '#d5dfd7',
  soft: '#e9efe9',
  bar: '#3b755c',
  tip: '#118552',
  signal: '#11945a',
  halo: '#d9f2e2',
};
const dark = {
  bg: '#10251e',
  ink: '#f3f8ef',
  muted: '#b0c8b9',
  rule: '#375044',
  soft: '#203e30',
  bar: '#79b495',
  tip: '#b0ed8b',
  signal: '#99edb3',
  halo: '#24593f',
};
type Palette = typeof light;
const sans = 'Geist, Helvetica, Arial, sans-serif';
const mono = 'Geist Mono, Menlo, monospace';

function text(
  x: number,
  y: number,
  value: string,
  size: number,
  color: string,
  weight = 400,
  anchor = 'start',
  family = sans,
) {
  return `<text x="${x}" y="${y}" fill="${color}" font-family="${family}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(value)}</text>`;
}

function rhythm(data: CardData, p: Palette, offset: number) {
  const days = data.days;
  const bins = Math.min(30, days.length);
  const groups = Array.from({ length: bins }, (_, i) => {
    const group = days.slice(
      Math.floor((i * days.length) / bins),
      Math.floor(((i + 1) * days.length) / bins),
    );
    return {
      date: group[0]?.date ?? '',
      tokens: group.reduce((n, d) => n + BigInt(d.totalTokens), 0n),
    };
  });
  const peak = groups.reduce((max, d) => (d.tokens > max ? d.tokens : max), 1n);
  const width = 280;
  const step = width / Math.max(1, bins);
  const bar = Math.min(29, step * 0.72);
  const bottom = 202 + offset;
  const n = offset ? 16 : 12;
  return groups
    .map(({ date, tokens }, i) => {
      const x = Math.round((480 + (i + 0.5) * step) * 10) / 10;
      const filled =
        tokens > 0n ? Math.max(1, Math.round(Number((tokens * BigInt(n) * 100n) / peak) / 100)) : 0;
      const current = i === bins - 1;
      const label =
        date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(
              new Date(`${date}T12:00:00Z`),
            )
          : '';
      const color = current ? p.tip : p.bar;
      const segments = (from: number, to: number, fill: string) => {
        const path = Array.from(
          { length: to - from },
          (_, j) => `M${x - bar / 2} ${bottom - 8 * (from + j)}h${bar}`,
        ).join('');
        return path
          ? `<path d="${path}" stroke="${fill}" stroke-width="5" stroke-linecap="round"/>`
          : '';
      };
      return `<g><title>${esc(date)} · ${tokens.toLocaleString('en-US')} tokens</title>${segments(0, filled, color)}${segments(filled, n, p.soft)}${bins <= 7 ? text(x, bottom + 26, label, 13, current ? p.tip : p.muted, current ? 700 : 400, 'middle') : ''}</g>`;
    })
    .join('');
}

export function renderShareCard(data: CardData, style = 'classic', social = false) {
  const name = data.name.trim() || data.username || 'NowCoding';
  const username = data.username ? `@${data.username.replace(/^@/, '')}` : '';
  const active = data.days.filter((d) => BigInt(d.totalTokens) > 0n).length;
  const period = (data.period ?? '7d').toUpperCase();
  const daysLabel =
    period === '7D'
      ? 'Last 7 days'
      : period === '30D'
        ? 'Last 30 days'
        : period === '90D'
          ? 'Last 90 days'
          : period === '1D'
            ? 'Today'
            : 'All time';
  const state = presenceLabel(data);
  const source = data.status === 'private' ? '' : sourceName(data.source);
  const label =
    source && data.status === 'live' && data.lastActiveAt
      ? [
          source,
          new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: data.timezone,
            hourCycle: 'h23',
            timeZoneName: 'shortOffset',
          })
            .format(new Date(data.lastActiveAt))
            .replace('GMT', 'UTC')
            .replace(/UTC[+-]0$/, 'UTC'),
        ].join(' · ')
      : source;
  const template = getCardTemplate(style);
  const note = data.message?.trim();
  const activity = active === 1 ? '1 active day' : `${active} active days`;
  if (template)
    return template.render({
      name: fitText(name, 19),
      handle: fitText(username, 19),
      tokens: fitText(data.tokens, 12),
      cost: '',
      model: fitText(data.model || source || '—', 12),
      streak: `${data.streak}d`,
      period,
      status: fitText(state || activity, 21),
      note: fitText(
        note ||
          (style === 'blueprint'
            ? source || username
            : [state, source].filter(Boolean).join(' · ')) ||
          activity,
        31,
      ),
      active: activity,
    });
  const p = data.theme === 'dark' ? dark : light;
  const height = social ? 420 : CARD_HEIGHT;
  const top = social ? 25 : 0;
  const middle = social ? 54 : 0;
  const footer = social ? 73 : 0;
  const title = esc(
    [name, username, state, source, note, daysLabel, activity, `${data.tokens} tokens`, 'NowCoding']
      .filter(Boolean)
      .join(' · '),
  );
  const nameLine = fitText(name, 14.8);
  const handle = fitText(username, 28);
  const live = data.status === 'live';
  const headline = note || (active > 0 ? activity : 'No activity yet');
  const lines = wrapNote(headline, 14.45);
  const caption = note
    ? `${daysLabel}  ·  ${activity}  ·  ${data.tokens} tokens`
    : `${data.tokens} tokens${data.streak > 0 ? `  ·  ${data.streak} day streak` : ''}`;
  const badgeColor = live ? p.signal : p.muted;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${social ? SOCIAL_WIDTH : CARD_WIDTH}" height="${social ? SOCIAL_HEIGHT : CARD_HEIGHT}" viewBox="0 0 800 ${height}" role="img" aria-label="${title}">
<title>${title}</title>
<rect x="0.75" y="0.75" width="798.5" height="${height - 1.5}" rx="${social ? 0 : 20}" fill="${p.bg}" stroke="${social ? p.bg : p.rule}" stroke-width="1.5"/>
${text(38, 57 + top, nameLine, 32, p.ink, 700)}
${handle ? text(39, 84 + top, handle, 16, p.muted, 400, 'start', mono) : ''}
${
  state
    ? `<g>${live ? `<circle cx="630" cy="${46 + top}" r="11" fill="${p.halo}"/><circle cx="630" cy="${46 + top}" r="5.5" fill="${p.signal}"/>` : ''}
${text(760, 53 + top, state, 19, badgeColor, live ? 700 : 400, 'end')}
${label ? text(760, 80 + top, fitText(label, 19), 16, p.muted, 400, 'end') : ''}</g>`
    : ''
}
${lines.map((line, i) => text(38, (lines.length === 1 ? 180 : 151 + i * 37) + middle, line, note ? 28 : 35, p.ink, note ? 400 : 700)).join('')}
${note ? '' : text(39, 222 + middle, daysLabel, 16, p.muted)}
${rhythm(data, p, middle)}
<path d="M39 ${252 + footer}H761" stroke="${p.rule}" fill="none"/>
${text(39, 299 + footer, fitText(caption, 28), 18, p.muted)}
${repositorySvgLink(`<g transform="translate(601 ${283 + footer})"><rect x="-8" y="-10" width="177" height="40" fill="${p.bg}"/><path d="M0 12V7M6 16V2M12 19V0M18 14V5M24 11V8" stroke="${p.tip}" stroke-width="3.6" stroke-linecap="round"/>
${text(35, 16, 'NowCoding', 18, p.ink, 700)}
<path d="M146 15l11-11m-9 0h9v9" fill="none" stroke="${p.ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`)}
</svg>`;
}
