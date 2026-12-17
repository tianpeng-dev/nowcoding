import { SaxesParser } from 'saxes';
import { z } from 'zod';
import { CARD_HEIGHT, CARD_WIDTH, escapeSvgText, repositoryFooter } from './index';
import blueprint from './templates/blueprint.json';
import paper from './templates/paper.json';

const metrics = [
  'name',
  'handle',
  'tokens',
  'cost',
  'model',
  'streak',
  'status',
  'period',
  'note',
  'active',
] as const;
export type CardMetrics = Record<Exclude<(typeof metrics)[number], 'note' | 'active'>, string> & {
  note?: string;
  active?: string;
};

const color = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const paint = /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|none)$/i;
const number = /^-?(?:\d{1,4}(?:\.\d{1,3})?|\.\d{1,3})$/;
const coordinates = /^[\d., \n-]+$/;
const path = /^[MmLlHhVvCcSsQqTtAaZz0-9., \n-]+$/;

const appearance = {
  fill: paint,
  stroke: paint,
  'stroke-width': number,
  opacity: /^(?:0(?:\.\d{1,3})?|1)$/,
};
const fonts = {
  'font-size': number,
  'font-weight': /^(?:400|500|600|700|800|900)$/,
  'font-family': /^(?:sans-serif|serif|monospace)$/,
  'text-anchor': /^(?:start|middle|end)$/,
  'letter-spacing': number,
};
const elements = new Map<string, Record<string, RegExp>>([
  ['svg', { xmlns: /^http:\/\/www\.w3\.org\/2000\/svg$/, viewBox: /^0 0 800 330$/ }],
  ['g', appearance],
  ['rect', { ...appearance, x: number, y: number, width: number, height: number, rx: number }],
  ['circle', { ...appearance, cx: number, cy: number, r: number }],
  ['line', { ...appearance, x1: number, y1: number, x2: number, y2: number }],
  ['polyline', { ...appearance, points: coordinates }],
  ['polygon', { ...appearance, points: coordinates }],
  ['path', { ...appearance, d: path }],
  ['text', { ...appearance, ...fonts, x: number, y: number }],
  ['tspan', { ...appearance, ...fonts, x: number, y: number, dx: number, dy: number }],
]);
const containers = new Set(['svg', 'g']);
const textNodes = new Set(['text', 'tspan']);
const placeholder = /\{\{([a-z]+)\}\}/g;

const localized = z
  .object({ en: z.string().trim().min(1).max(160), 'zh-CN': z.string().trim().min(1).max(160) })
  .strict();
const templateSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,39}$/)
      .refine((id) => id !== 'classic'),
    name: localized,
    description: localized,
    author: z.string().regex(/^[a-z\d][a-z\d-]{0,38}$/i),
    license: z.literal('MIT'),
    background: z.string().regex(color),
    footerColor: z.string().regex(color),
    svg: z.array(z.string().max(2000)).min(1).max(100),
  })
  .strict();

type Template = Omit<z.infer<typeof templateSchema>, 'svg'> & {
  render(values: CardMetrics): string;
};

export function compileCardTemplate(source: unknown): Template {
  const { svg, ...metadata } = templateSchema.parse(source);
  const xml = svg.join('\n');
  if (Buffer.byteLength(xml) > 12_000) throw new Error('Card SVG exceeds 12 KB');

  const parser = new SaxesParser();
  const stack: string[] = [];
  const parts: Array<(values: CardMetrics) => string> = [];
  const used = new Set<string>();
  let nodes = 0;
  const literal = (markup: string) => parts.push(() => markup);
  const invalid = (what: string): never => {
    throw new Error(`Invalid card SVG: ${what}`);
  };
  parser.on('doctype', () => invalid('DOCTYPE'));
  parser.on('processinginstruction', () => invalid('processing instruction'));
  parser.on('cdata', () => invalid('CDATA'));
  parser.on('opentag', ({ name, attributes }) => {
    const allow = elements.get(name);
    const parent = stack.at(-1);
    if (!allow || ++nodes > 96 || stack.length > 8) invalid(name);
    if (name === 'svg') {
      if (parent || attributes.viewBox !== '0 0 800 330' || !attributes.xmlns) invalid('root');
    } else if (!parent || !(name === 'tspan' ? textNodes.has(parent) : containers.has(parent))) {
      invalid(name);
    }
    const attrs = Object.entries(attributes)
      .map(([key, value]) => {
        if (!allow?.[key] || !Object.hasOwn(allow, key) || !allow[key]?.test(value)) {
          invalid(`${name}.${key}`);
        }
        return ` ${key}="${escapeSvgText(value)}"`;
      })
      .join('');
    if (name !== 'svg') literal(`<${name}${attrs}>`);
    stack.push(name);
  });
  parser.on('text', (value) => {
    if (!textNodes.has(stack.at(-1) ?? '')) {
      if (value.trim()) invalid('text outside a text element');
      return;
    }
    const text = value;
    const fields = [...text.matchAll(placeholder)].map((match) => match[1] as keyof CardMetrics);
    if (text.replace(placeholder, '').includes('{{')) invalid('malformed metric');
    for (const field of fields) {
      if (!metrics.includes(field)) invalid(`unknown metric ${field}`);
      used.add(field);
    }
    parts.push((values) =>
      escapeSvgText(text.replace(placeholder, (_, key: keyof CardMetrics) => values[key] ?? '')),
    );
  });
  parser.on('closetag', ({ name }) => {
    stack.pop();
    if (name !== 'svg') literal(`</${name}>`);
  });
  parser.write(xml).close();
  for (const required of ['name', 'tokens', 'period']) {
    if (!used.has(required)) invalid(`missing metric ${required}`);
  }
  return {
    ...metadata,
    render(values) {
      const title = escapeSvgText(`${values.name} · NowCoding · ${values.period}`);
      const body = parts.map((part) => part(values)).join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 800 330" role="img" aria-label="${title}"><title>${title}</title><rect width="800" height="330" fill="${metadata.background}"/><g font-family="sans-serif">${body}</g><rect y="305" width="800" height="25" fill="${metadata.background}"/>${repositoryFooter(metadata.footerColor)}</svg>`;
    },
  };
}

const templates = [blueprint, paper].map(compileCardTemplate);
if (new Set(templates.map(({ id }) => id)).size !== templates.length) {
  throw new Error('Duplicate card template id');
}

export const cardTemplates = templates.map(({ render: _render, ...metadata }) => metadata);

export function getCardTemplate(id: string | undefined | null) {
  return templates.find((template) => template.id === id);
}
