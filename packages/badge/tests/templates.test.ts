import '../prepare-fonts.mjs';
import { describe, expect, it } from 'vitest';
import { PROJECT_REPOSITORY, SOCIAL_HEIGHT, SOCIAL_WIDTH, readmeCardMarkdown } from '../src/index';
import { cardPng } from '../src/png';
import {
  type CardMetrics,
  cardTemplates,
  compileCardTemplate,
  getCardTemplate,
} from '../src/templates';
import blueprint from '../src/templates/blueprint.json';

const metrics: CardMetrics = {
  name: '开发者 <Admin> & Co.',
  handle: '@contributor',
  tokens: '0',
  cost: 'hidden',
  model: 'none',
  status: 'offline',
  streak: '0d',
  period: '7D',
};

describe('card store', () => {
  it.each([
    ['你', '好'],
    ['A', 'B'],
    ['7', '9'],
  ])('renders distinct glyphs for %s and %s without system fonts', async (a, b) => {
    const render = (glyph: string) =>
      cardPng(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 330"><text x="80" y="200" font-size="100" font-family="sans-serif">${glyph}</text></svg>`,
      );
    const [first, second, blank] = await Promise.all([render(a), render(b), render('')]);
    expect(first.equals(second)).toBe(false);
    expect(first.equals(blank)).toBe(false);
    expect(second.equals(blank)).toBe(false);
  });
  it.each(cardTemplates.map(({ id }) => id))(
    'renders %s as a linked SVG and social PNG',
    async (id) => {
      const template = getCardTemplate(id);
      if (!template) throw new Error(`Missing template ${id}`);
      const svg = template.render(metrics);
      expect(svg).toContain('开发者 &lt;Admin&gt; &amp; Co.');
      expect(svg).toContain(`href="${PROJECT_REPOSITORY}"`);
      const png = await cardPng(svg);
      expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
      expect(png.readUInt32BE(16)).toBe(SOCIAL_WIDTH);
      expect(png.readUInt32BE(20)).toBe(SOCIAL_HEIGHT);
      expect(png.length).toBeLessThan(256_000);
    },
  );

  it.each([
    '<script>0</script>',
    '<foreignObject/>',
    '<image href="https://example.com/asset"/>',
    '<rect fill="url(https://example.com/asset)"/>',
    '<g onclick="alert(1)"/>',
    '<text>{{unknown}}</text>',
    '<text><![CDATA[test]]></text>',
  ])('rejects %s', (fragment) => {
    const svg = [...blueprint.svg.slice(0, -1), fragment, '</svg>'];
    expect(() => compileCardTemplate({ ...blueprint, svg })).toThrow('Invalid card SVG');
  });

  it('adds an outer repository link for Markdown images', () => {
    expect(readmeCardMarkdown('https://nowcoding.cc/u/user/card.svg?style=blueprint')).toBe(
      `[![NowCoding activity](https://nowcoding.cc/u/user/card.svg?style=blueprint)](${PROJECT_REPOSITORY})`,
    );
  });
});
