import type { CardData } from './card';

// Deterministic, fictional data shared by the store, homepage and the checked-in README preview.
export const exampleCard: CardData = {
  name: 'Mika Chen',
  username: 'mikachen',
  status: 'live',
  source: 'codex',
  model: 'GPT-5.4',
  message: 'Building offline search for an open source editor.',
  asOf: '2026-12-17T10:40:00Z',
  lastActiveAt: '2026-12-17T10:39:00Z',
  timezone: 'UTC',
  days: [980000, 1640000, 0, 2120000, 1370000, 3120000, 3170000].map((n, index) => ({
    date: `2026-12-${11 + index}`,
    totalTokens: String(n),
  })),
  tokens: '12.4M',
  streak: 4,
};
