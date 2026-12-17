import { getDb, leaderboardEntries } from '@nowcoding/cloud-db';
import { and, isNull, lt } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';
import { acceptedActivity, rankActivity, scopePart } from '../../../../lib/leaderboard-data';
import { METRICS } from '../../../../lib/leaderboard-metrics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Snapshots are optional for reporting. Use one source query and batch inserts for all scopes.
export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const generatedAt = new Date();
  const rows = await acceptedActivity(generatedAt, '30d', true);
  const scopes = new Set(['all']);
  for (const row of rows) {
    scopes.add(`source:${scopePart(row.source)}`);
    scopes.add(`model_family:${scopePart(row.family)}`);
  }
  const ranges = ['1d', '7d', '30d'] as const;
  const entries: (typeof leaderboardEntries.$inferInsert)[] = [];
  for (const range of ranges)
    for (const scope of scopes)
      for (const metric of METRICS) {
        for (const { userId, publicValue, score, rank } of rankActivity(rows, {
          range,
          scope,
          metric,
        })) {
          entries.push({
            range,
            scope,
            metric,
            userId,
            publicValue,
            rank,
            score: String(score),
            generatedAt,
          });
        }
      }
  await getDb().transaction(async (tx) => {
    for (let i = 0; i < entries.length; i += 500)
      await tx.insert(leaderboardEntries).values(entries.slice(i, i + 500));
    await tx
      .delete(leaderboardEntries)
      .where(
        and(isNull(leaderboardEntries.excludedAt), lt(leaderboardEntries.generatedAt, generatedAt)),
      );
  });
  return NextResponse.json({
    generatedAt: generatedAt.toISOString(),
    ranges,
    scopes: scopes.size,
    metrics: METRICS,
    inserted: entries.length,
  });
}

export const GET = POST;
