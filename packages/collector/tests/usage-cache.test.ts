import { appendFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UsageFileCache } from '@nowcoding/parsers';
import { expect, it, vi } from 'vitest';
import { readUsageRecords } from '../src/collect';

it('uses unchanged logs, recounts modified files, drops removed ones and never caches broken or raw project data', async () => {
  const home = await mkdtemp(join(tmpdir(), 'usage-cache-'));
  const cache = new UsageFileCache();
  const save = vi.spyOn(cache, 'write');
  const path = join(home, '.claude', 'projects', 'sample');
  const read = (allow = false) => readUsageRecords(['claude-code'], allow, home, cache);
  const file = join(path, 'a.jsonl');
  const line = (id: string, count: number) =>
    `${JSON.stringify({
      sessionId: 'demo',
      requestId: `request-${id}`,
      timestamp: '2026-01-01T00:00:00Z',
      message: {
        id,
        model: 'opus',
        usage: { input_tokens: 10, output_tokens: count },
        content: 'never retained',
      },
    })}\n`;
  try {
    await mkdir(path, { recursive: true });
    await writeFile(file, line('first', 2) + line('first', 12) + line('first', 4));
    expect((await read()).records).toMatchObject([{ outputTokens: 12, project: 'unknown' }]);
    expect((await read()).records).toHaveLength(1);
    expect(save).toHaveBeenCalledOnce();
    expect(JSON.stringify(save.mock.calls)).not.toContain('never retained');
    expect((await read(true)).records[0]?.project).toBe('sample');
    expect(save).toHaveBeenCalledOnce();
    await appendFile(file, line('second', 12));
    expect((await read()).records).toHaveLength(2);
    await appendFile(file, '{oops');
    expect((await read()).errors).toHaveLength(1);
    expect(save).toHaveBeenCalledTimes(2);
    await rm(file);
    expect((await read()).records).toHaveLength(0);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
