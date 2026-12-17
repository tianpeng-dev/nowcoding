'use server';

import { resolveStyle } from '@nowcoding/badge/card';
import { getDb } from '@nowcoding/cloud-db';
import type { Route } from 'next';
import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { joinArenaForUser, leaveArenaForUser } from '../../lib/arena-consent';
import { currentBrowserAccount } from '../../lib/browser-session';

async function updateArena(form: FormData, joined: boolean) {
  const [current, locale] = await Promise.all([currentBrowserAccount(), getLocale()]);
  const back = `${locale === 'zh-CN' ? '/zh-CN' : ''}/onboarding?style=${resolveStyle(form.get('style'))}`;
  if (!current) redirect(`${back}&status=sign-in-required` as Route);
  await (joined ? joinArenaForUser : leaveArenaForUser)(getDb(), current.user.id);
  revalidatePath('/onboarding');
  redirect(`${back}&status=${joined ? 'arena-joined' : 'arena-left'}` as Route);
}
export async function joinArenaFromOnboarding(form: FormData) {
  await updateArena(form, true);
}
export async function leaveArenaFromOnboarding(form: FormData) {
  await updateArena(form, false);
}
