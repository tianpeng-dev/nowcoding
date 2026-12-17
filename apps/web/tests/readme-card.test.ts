import { describe, expect, it } from 'vitest';
import { type ReadmeCardData, renderReadmeCardSvg } from '../lib/readme-card';

const card: ReadmeCardData = {
  displayName: 'Peng <Dev>',
  githubHandle: 'peng',
  timezone: 'Asia/Shanghai',
  period: '7d',
  theme: 'light',
  asOf: '2026-12-17T10:41:00Z',
  live: { status: 'live', currentSource: 'codex', lastActiveAt: '2026-12-17T10:40:00Z' },
  stats: {
    totalTokens: 1200000n,
    topModel: 'hidden-model',
    sparkline: [{ date: '2026-12-17', tokens: 1200000n }],
  },
  streak: 3,
};

describe('self-hosted README card', () => {
  it('uses the shared Now card and omits speculative metrics', () => {
    const svg = renderReadmeCardSvg(card);
    for (const value of [
      'Peng &lt;Dev&gt;',
      '@peng',
      '1.2M',
      '1 active day',
      'Coding now',
      'Codex',
      'Last 7 days',
      'NowCoding',
    ])
      expect(svg).toContain(value);
    expect(svg).not.toMatch(/saved|hidden-model|peak|cost|undefined|NaN|@keyframes|foreignObject/i);
    expect(svg).toContain('width="800" height="330"');
  });
  it.each(['classic', 'blueprint', 'paper'])(
    'applies privacy and repository links in %s',
    (style) => {
      const svg = renderReadmeCardSvg(
        { ...card, live: { status: 'private', lastActiveAt: null, currentSource: 'codex' } },
        style,
      );
      expect(svg).not.toMatch(/Codex|Coding now|private|hidden|2026-12-17T10/);
      expect(svg).toContain('href="https://github.com/tianpeng-dev/nowcoding"');
    },
  );
  it('supports dark and empty states', () => {
    const svg = renderReadmeCardSvg({ ...card, theme: 'dark', live: null, stats: null, streak: 0 });
    expect(svg).toContain('#10251e');
    expect(svg).toContain('No activity yet');
    expect(svg).not.toMatch(/null|NaN|undefined|Coding now/);
  });
  it('bounds visible labels and escapes potentially unsafe text', () => {
    const svg = renderReadmeCardSvg({
      ...card,
      displayName: `${'彭'.repeat(80)}<script>`,
      githubHandle: '&"<>'.repeat(28),
    });
    expect(svg).toContain('…');
    expect(svg).toContain('&amp;&quot;&lt;&gt;');
    expect(svg).not.toContain('<script>');
    expect(svg.match(/<text[^>]*>[^<]+/g)?.join('')).not.toContain('彭'.repeat(16));
  });
  it('uses a native social canvas and the requested date range', () => {
    expect(renderReadmeCardSvg({ ...card, period: '30d' }, 'classic', true)).toContain(
      'width="1200" height="630"',
    );
    expect(renderReadmeCardSvg({ ...card, period: '30d' })).toContain('Last 30 days');
    expect(renderReadmeCardSvg({ ...card, period: 'all' })).toContain('All time');
    expect(renderReadmeCardSvg({ ...card, period: '1d' })).toContain('Today');
  });
});
