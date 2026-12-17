import { PROJECT_REPOSITORY } from '@nowcoding/badge';

export const V1_BADGE_TYPES = ['today', 'week', 'total', 'model', 'streak', 'live'] as const;

export type V1BadgeType = (typeof V1_BADGE_TYPES)[number];

export function isV1BadgeType(value: string): value is V1BadgeType {
  return (V1_BADGE_TYPES as readonly string[]).includes(value);
}

export function badgeEmbedMarkdown(baseUrl: string, altName = 'NowCoding'): string {
  const root = baseUrl.replace(/\/$/, '');
  return [
    ...V1_BADGE_TYPES.map(
      (type) => `![${type[0]?.toUpperCase()}${type.slice(1)}](${root}/badge/${type}.svg)`,
    ),
    `![${altName} Card](${root}/card.svg)`,
  ]
    .map((image) => `[${image}](${PROJECT_REPOSITORY})`)
    .join('\n');
}
