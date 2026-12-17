import type { CardData } from '@nowcoding/badge/card';
import { toLocalDateKey } from '@nowcoding/core';
import type { PublicProfileUser } from './profile-data';

const FRESH_MS = 30_000;
const FALLBACK_MS = 5 * 60_000;
const MAX_PROFILES = 128;

type Entry = { revision: string; data?: CardData; asOf: number; pending?: Promise<CardData> };

// This cache never grants visibility. Callers must load an eligible public user from
// the database on every request. Only aggregates are reused across styles and formats.
export function createCardCache() {
  const entries = new Map<string, Entry>();
  return async function cardSnapshot(
    username: string,
    user: PublicProfileUser | null,
    load: () => Promise<CardData>,
    now = new Date(),
  ) {
    const key = username.toLowerCase();
    if (!user) {
      entries.delete(key);
      return null;
    }
    const revision = JSON.stringify([
      user.id,
      user.revision,
      user.displayName,
      user.nowText,
      user.timezone,
      user.showLive,
      toLocalDateKey(now, user.timezone),
    ]);
    const cached = entries.get(key);
    const entry: Entry = cached?.revision === revision ? cached : { revision, asOf: 0 };
    const age = +now - entry.asOf;
    if (entry.data && age >= 0 && age < FRESH_MS) return entry.data;
    if (entry.pending) return entry.pending;
    entries.delete(key);
    if (entries.size >= MAX_PROFILES) {
      const first = entries.keys().next().value;
      if (first !== undefined) entries.delete(first);
    }
    entries.set(key, entry);
    entry.pending = load()
      .then((value) => {
        entry.data = value;
        entry.asOf = +now;
        return value;
      })
      .catch((error) => {
        // A recent aggregate can survive a transient query failure. Never replay a live
        // signal, location in a tool, or yesterday's calendar after an unsuccessful refresh.
        if (!entry.data || age < 0 || age >= FALLBACK_MS) throw error;
        return {
          ...entry.data,
          asOf: now.toISOString(),
          status: 'private' as const,
          lastActiveAt: null,
          source: null,
        };
      })
      .finally(() => {
        entry.pending = undefined;
      });
    return entry.pending;
  };
}
export const cardSnapshot = createCardCache();
