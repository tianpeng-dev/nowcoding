import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardStyles, renderShareCard, resolveStyle } from '../src/card';
import { exampleCard } from '../src/example';
import { PROJECT_REPOSITORY } from '../src/index';

describe('shared Now card', () => {
  it('ships an offline README preview identical to the homepage sample', () => {
    const file = new URL('../../../docs/assets/nowcoding.svg', import.meta.url);
    const svg = `${renderShareCard(exampleCard)}\n`;
    if (process.env.UPDATE_CARD_FIXTURE === '1') writeFileSync(file, svg);
    expect(readFileSync(file, 'utf8')).toBe(svg);
  });
  it.each(cardStyles.map((style) => style.id))(
    'keeps %s private fields out and links back to the repo',
    (style) => {
      const svg = renderShareCard(
        {
          ...exampleCard,
          status: 'private',
          name: '中文开发者',
          message: '<script> & "Hello"\u0000',
        },
        style,
      );
      expect(svg).toContain(PROJECT_REPOSITORY);
      expect(svg).toContain('中文开发者');
      expect(svg).toContain('&lt;script&gt;');
      expect(svg).not.toMatch(/Coding now|Codex|10:39|hidden|undefined|<script|foreignObject/);
      expect(Buffer.byteLength(svg)).toBeLessThan(16000);
    },
  );
  it('keeps a selected style on the way to onboarding and falls back to the owner preference', () => {
    expect(resolveStyle('paper', 'blueprint')).toBe('paper');
    expect(resolveStyle(undefined, 'blueprint')).toBe('blueprint');
    expect(resolveStyle(['paper'], 'no-such-style')).toBe('classic');
  });
});
