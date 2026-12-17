import { type CardData, renderShareCard } from '@nowcoding/badge/card';
import type { NowResponse } from '@nowcoding/core';
import type { PeriodStats } from '@nowcoding/db';
import { formatSafeTokens } from './public-surface';

export interface ReadmeCardData {
  displayName: string;
  githubHandle?: string | null;
  timezone: string;
  period: string;
  theme: 'light' | 'dark';
  asOf: string;
  stats: Pick<PeriodStats, 'sparkline' | 'totalTokens' | 'topModel'> | null;
  live: Pick<NowResponse, 'lastActiveAt' | 'currentSource' | 'status'> | null;
  streak: number;
}

export function renderReadmeCardSvg(input: ReadmeCardData, style?: string, social = false) {
  const card: CardData = {
    name: input.displayName,
    username: input.githubHandle,
    source: input.live?.currentSource,
    model: input.stats?.topModel,
    status: input.live?.status ?? 'inactive',
    lastActiveAt: input.live?.lastActiveAt,
    asOf: input.asOf,
    timezone: input.timezone,
    theme: input.theme,
    period: input.period,
    days:
      input.stats?.sparkline.map((day) => ({
        date: day.date,
        totalTokens: day.tokens.toString(),
      })) ?? [],
    streak: input.streak,
    tokens: formatSafeTokens(input.stats?.totalTokens ?? 0n),
  };
  return renderShareCard(card, style, social);
}
