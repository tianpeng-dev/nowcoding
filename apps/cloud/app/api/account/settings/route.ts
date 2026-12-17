import { getDb, usageBuckets, users } from '@nowcoding/cloud-db';
import { eq, sql } from 'drizzle-orm';
import { type NextRequest, NextResponse } from 'next/server';
import { DEFAULT_ACCOUNT_SETTINGS } from '../../../../lib/account-settings';
import { rejectCrossSiteBrowserMutation } from '../../../../lib/browser-mutation';
import {
  GITHUB_IDENTITY_COOKIE,
  getCurrentBrowserUserReadOnlyFromCookie,
} from '../../../../lib/browser-session';
import { authenticateDeviceRequest } from '../../../../lib/device-auth';
import { publishingChanges, publishingSchema } from '../../../../lib/publishing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request: NextRequest) {
  const device = await authenticateDeviceRequest(request.headers.get('authorization'));
  if (!device) return jsonNoStore({ error: 'unauthorized' }, 401);
  const [profile] = await getDb()
    .select({
      hasUsage: sql<boolean>`exists(select 1 from ${usageBuckets} where ${usageBuckets.userId}=${device.userId}::uuid and ${usageBuckets.totalTokens}>0 and ${usageBuckets.bucketStart}<=now())`,
      pausedAt: users.profilePausedAt,
      hiddenAt: users.hiddenAt,
      timezone: users.timezone,
      showLive: users.showLive,
      nowText: users.nowText,
      cardStyle: users.cardStyle,
      displayName: users.displayName,
    })
    .from(users)
    .where(eq(users.id, device.userId))
    .limit(1);
  if (!profile) return jsonNoStore({ error: 'unauthorized' }, 401);
  const paused = !!(profile.pausedAt || profile.hiddenAt);
  return jsonNoStore({
    ...DEFAULT_ACCOUNT_SETTINGS,
    paused,
    hasUsage: profile.hasUsage,
    showLive: !paused && profile.showLive,
    timezone: profile.timezone ?? 'UTC',
    nowText: profile.nowText,
    cardStyle: profile.cardStyle,
    displayName: profile.displayName,
  });
}

// Only a signed-in owner can publish or resume a profile. Device credentials remain read-only here.
export async function POST(request: NextRequest) {
  const rejected = rejectCrossSiteBrowserMutation(request);
  if (rejected) return rejected;
  const owner = await getCurrentBrowserUserReadOnlyFromCookie(
    request.cookies.get(GITHUB_IDENTITY_COOKIE)?.value,
  );
  if (!owner) return jsonNoStore({ error: 'unauthorized' }, 401);
  const input = publishingSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return jsonNoStore({ error: 'invalid_settings' }, 400);
  await getDb().update(users).set(publishingChanges(input.data)).where(eq(users.id, owner.user.id));
  return jsonNoStore({ ok: true, paused: input.data.paused || !!owner.user.hiddenAt });
}
