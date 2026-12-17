import { leaderboardQuerySchema } from '@nowcoding/core/cloud';
import { type NextRequest, NextResponse } from 'next/server';
import { readLeaderboard } from '../../../lib/leaderboard-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const parsed = leaderboardQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success)
    return NextResponse.json(
      { error: 'invalid_query', issues: parsed.error.issues },
      { status: 400 },
    );
  return NextResponse.json(await readLeaderboard(parsed.data), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
