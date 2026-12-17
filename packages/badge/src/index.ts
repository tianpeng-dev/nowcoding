export const MAGPIE_INSTALL = 'https://usemagpie.ai/p/magpie-nowcoding';
export const BADGE_PACKAGE_VERSION = '0.0.0';
export const PROJECT_REPOSITORY = 'https://github.com/tianpeng-dev/nowcoding';
export const CARD_WIDTH = 800;
export const CARD_HEIGHT = 330;
export const SOCIAL_WIDTH = 1200;
export const SOCIAL_HEIGHT = 630;
export const CARD_CACHE_CONTROL = 'public, max-age=0, must-revalidate';

export function escapeSvgText(value: string): string {
  return value
    .replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function repositorySvgLink(content: string): string {
  return `<a href="${PROJECT_REPOSITORY}" target="_top">${content}</a>`;
}

export function repositoryFooter(color: string): string {
  return repositorySvgLink(
    `<text x="760" y="321" fill="${color}" font-family="sans-serif" font-size="12" text-anchor="end">github.com/tianpeng-dev/nowcoding</text>`,
  );
}

export function readmeCardMarkdown(card: string): string {
  return `[![NowCoding activity](${card})](${PROJECT_REPOSITORY})`;
}

export function svgResponse(svg: string): Response {
  return new Response(svg, {
    headers: {
      'Cache-Control': CARD_CACHE_CONTROL,
      'Content-Security-Policy': "default-src 'none'; base-uri 'none'; style-src 'unsafe-inline'",
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function cardLinks(base: string, style?: string) {
  const profile = base.replace(/\/+$/, '');
  const query = style ? `?style=${encodeURIComponent(style)}` : '';
  return {
    profile: profile + query,
    card: `${profile}/card.svg${query}`,
    png: `${profile}/card.png${query}`,
  };
}

export function formatCompactTokenTotal(value: string): string {
  const total = BigInt(value);
  const thresholds: Array<[bigint, string]> = [
    [1_000_000_000_000_000n, 'P'],
    [1_000_000_000_000n, 'T'],
    [1_000_000_000n, 'B'],
    [1_000_000n, 'M'],
  ];
  const threshold = thresholds.find(([minimum]) => total >= minimum);

  if (!threshold) {
    return total.toLocaleString('en-US');
  }

  const [divisor, suffix] = threshold;
  const scaledTenths = (total * 10n + divisor / 2n) / divisor;
  const whole = scaledTenths / 10n;
  const tenths = scaledTenths % 10n;
  const formatted =
    tenths === 0n
      ? whole.toLocaleString('en-US')
      : `${whole.toLocaleString('en-US')}.${tenths.toString()}`;

  return `${formatted}${suffix}`;
}
