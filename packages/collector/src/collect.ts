import os from 'node:os';
import { type MessageRecord, aggregateToBuckets, extractSessions } from '@nowcoding/core';
import {
  type ParserContext,
  type UsageFileCache,
  allParsers,
  parserMetadata,
} from '@nowcoding/parsers';

export const availableSources = parserMetadata
  .filter((item) => item.status !== 'disabled')
  .map(({ source, displayName }) => ({ source, displayName }));

export async function readUsageRecords(
  sources: string[],
  allowProject = false,
  homeDir = process.env.NOWCODING_SOURCE_HOME ?? os.homedir(),
  usageCache?: UsageFileCache,
) {
  const records: MessageRecord[] = [];
  const errors: { source: string; message: string }[] = [];
  const files: ParserContext['scannedFiles'] = [];
  for (const parser of allParsers()) {
    if (!sources.includes(parser.source)) continue;
    const context = {
      homeDir,
      hostname: os.hostname(),
      allowProject,
      fileCache: {},
      usageCache,
      scannedFiles: files,
    };
    if (!(await parser.detect(context))) continue;
    const result = await parser.parse(context);
    if (result.errors.length) {
      errors.push(...result.errors.map((e) => ({ source: parser.source, message: e.error })));
    }
    for (const record of result.records) {
      records.push({ ...record, project: allowProject ? record.project : 'unknown' });
    }
  }
  return { records, errors, files };
}

export async function collect(
  sources: string[],
  allowProject = false,
  homeDir?: string,
  usageCache?: UsageFileCache,
) {
  const { records, errors, files } = await readUsageRecords(
    sources,
    allowProject,
    homeDir,
    usageCache,
  );
  const failedSources = new Set(errors.map(({ source }) => source));
  const complete = records.filter(({ source }) => !failedSources.has(source));
  return {
    buckets: aggregateToBuckets(complete),
    sessions: extractSessions(complete),
    errors,
    files,
  };
}
