import type { MessageRecord } from '@nowcoding/core';
import type { ParserContext, ParserResult } from './base-parser';

type FileStats = { mtimeMs: number; size: number };
type ParsedFile = { source: string; mtime: number; size: number; records: MessageRecord[] };

// An opt-in, process-local cache. Reuse only sanitized usage records for files
// still on disk. Never keep transcripts, raw JSON, or partially read files.
export class UsageFileCache {
  private readonly files = new Map<string, ParsedFile>();
  private weight = 0;
  constructor(private readonly budget = 100_000) {}

  clear() {
    this.files.clear();
    this.weight = 0;
  }
  private forget(path: string) {
    const old = this.files.get(path);
    if (old) {
      this.files.delete(path);
      this.weight -= old.records.length + 1;
    }
  }
  read(path: string, stat: FileStats, source: string) {
    const cached = this.files.get(path);
    if (!cached) return;
    if (cached.source === source && cached.size === stat.size && cached.mtime === stat.mtimeMs) {
      this.files.delete(path);
      this.files.set(path, cached);
      return cached.records;
    }
    this.forget(path);
  }
  write(path: string, stat: FileStats, source: string, records: MessageRecord[]) {
    this.forget(path);
    if (records.length + 1 > this.budget || records.some((r) => r.project !== 'unknown')) return;
    while (this.weight + records.length + 1 > this.budget) {
      const first = this.files.keys().next().value;
      if (first === undefined) break;
      this.forget(first);
    }
    this.files.set(path, { source, mtime: stat.mtimeMs, size: stat.size, records });
    this.weight += records.length + 1;
  }
}

export function startFile(ctx: ParserContext, result: ParserResult, path: string, stat: FileStats) {
  const cache = ctx.allowProject ? undefined : ctx.usageCache;
  const records = cache?.read(path, stat, result.source);
  if (records) {
    for (const item of records) result.records.push(item);
    return null;
  }
  const index = result.records.length;
  const errors = result.errors.length;
  return () => {
    if (cache && errors === result.errors.length)
      cache.write(path, stat, result.source, result.records.slice(index));
  };
}
