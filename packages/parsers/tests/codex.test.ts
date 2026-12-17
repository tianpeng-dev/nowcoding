import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CodexParser } from '../src/index';
import {
  makeTempHome,
  parserContext,
  readParserFixture,
  removeTempHome,
  writeFixture,
} from './helpers';

let tmp: string;

beforeEach(async () => {
  tmp = await makeTempHome('nowcoding-codex-');
});

afterEach(async () => {
  await removeTempHome(tmp);
});

describe('CodexParser', () => {
  it('parses Codex Desktop token_count events from last_token_usage', async () => {
    await writeFixture(
      tmp,
      '.codex/sessions/2026/05/14/rollout.jsonl',
      await readParserFixture('codex', 'typical.jsonl'),
    );

    const parser = new CodexParser();
    const result = await parser.parse(parserContext(tmp));

    expect(result.records).toHaveLength(1);
    expect(result.records[0]).toMatchObject({
      source: 'codex',
      model: 'gpt-5.5',
      project: 'unknown',
      inputTokens: 33,
      outputTokens: 3,
      cachedInputTokens: 12,
      reasoningOutputTokens: 3,
      sessionId: 'session-1',
    });
  });

  it('derives the project from Codex cwd when project upload is allowed', async () => {
    await writeFixture(
      tmp,
      '.codex/sessions/2026/05/14/rollout.jsonl',
      await readParserFixture('codex', 'edge.jsonl'),
    );

    const parser = new CodexParser();
    const result = await parser.parse(parserContext(tmp, true));

    expect(result.records[0]?.project).toBe('NowCoding');
  });

  it('counts repeated usage notifications once and keeps equal-sized requests with new totals', async () => {
    const original = await readParserFixture('codex', 'typical.jsonl');
    const last = JSON.parse(original.trim().split('\n').at(-1) ?? '');
    const repeated = { ...last, timestamp: '2026-05-14T08:00:01.000Z' };
    const next = structuredClone(last);
    next.timestamp = '2026-05-14T08:00:02.000Z';
    next.payload.info.total_token_usage.input_tokens += 45;
    next.payload.info.total_token_usage.output_tokens += 6;
    await writeFixture(
      tmp,
      '.codex/sessions/render.jsonl',
      [original.trimEnd(), JSON.stringify(repeated), JSON.stringify(next)].join('\n'),
    );
    const { records, errors } = await new CodexParser().parse(parserContext(tmp));
    expect(errors).toEqual([]);
    expect(records.map((record) => record.timestamp.toISOString())).toEqual([
      last.timestamp,
      next.timestamp,
    ]);
  });
});
