import { devices, getDb } from '@nowcoding/cloud-db';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { Link, redirect } from '../../../i18n/navigation';
import { resolveAppLocale } from '../../../i18n/routing';
import {
  GITHUB_IDENTITY_COOKIE,
  getCurrentBrowserUserFromCookie,
  getCurrentBrowserUserReadOnlyFromCookie,
  githubSignInHref,
} from '../../../lib/browser-session';
import { writeAccountSecurityEvent } from '../../../lib/security-events';
import CloudNav from '../../components/cloud-nav';
import SubmitButton from './submit-button';

export const dynamic = 'force-dynamic';

type AccountDevicesPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function formString(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === 'string' ? value.trim() : '';
}

async function currentUserFromCookie() {
  const cookieStore = await cookies();
  return getCurrentBrowserUserFromCookie(cookieStore.get(GITHUB_IDENTITY_COOKIE)?.value);
}

async function renameDevice(formData: FormData): Promise<void> {
  'use server';

  const id = formString(formData, 'id');
  const name = formString(formData, 'name');

  if (!id || !name || name.length > 80) {
    return redirect({ href: '/account/devices?status=invalid', locale: await getLocale() });
  }

  const currentUser = await currentUserFromCookie();

  if (!currentUser) {
    return redirect({ href: '/account/devices?status=rename-failed', locale: await getLocale() });
  }

  const now = new Date();
  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const [device] = await tx
      .update(devices)
      .set({ name, updatedAt: now })
      .where(
        and(eq(devices.id, id), eq(devices.userId, currentUser.user.id), isNull(devices.revokedAt)),
      )
      .returning({ id: devices.id });

    if (!device) {
      return false;
    }

    await writeAccountSecurityEvent(
      {
        userId: currentUser.user.id,
        deviceId: device.id,
        eventType: 'device_renamed',
        metadata: { name },
      },
      tx,
    );

    return true;
  });

  if (!updated) {
    return redirect({ href: '/account/devices?status=rename-failed', locale: await getLocale() });
  }

  revalidatePath('/account/devices');
  redirect({ href: '/account/devices?status=renamed', locale: await getLocale() });
}

async function revokeDevice(formData: FormData): Promise<void> {
  'use server';

  const id = formString(formData, 'id');

  if (!id) {
    return redirect({ href: '/account/devices?status=invalid', locale: await getLocale() });
  }

  const currentUser = await currentUserFromCookie();

  if (!currentUser) {
    return redirect({ href: '/account/devices?status=revoke-failed', locale: await getLocale() });
  }

  const db = getDb();
  const now = new Date();
  const revoked = await db.transaction(async (tx) => {
    const [device] = await tx
      .update(devices)
      .set({
        revokedAt: now,
        revokedReason: 'user_revoked',
        updatedAt: now,
      })
      .where(
        and(eq(devices.id, id), eq(devices.userId, currentUser.user.id), isNull(devices.revokedAt)),
      )
      .returning({ id: devices.id });

    if (device) {
      await writeAccountSecurityEvent(
        {
          userId: currentUser.user.id,
          deviceId: device.id,
          eventType: 'device_revoked',
        },
        tx,
      );

      return true;
    }

    const [existingDevice] = await tx
      .select({ id: devices.id, revokedAt: devices.revokedAt })
      .from(devices)
      .where(and(eq(devices.id, id), eq(devices.userId, currentUser.user.id)))
      .limit(1);

    return Boolean(existingDevice?.revokedAt);
  });

  if (!revoked) {
    return redirect({ href: '/account/devices?status=revoke-failed', locale: await getLocale() });
  }

  revalidatePath('/account/devices');
  redirect({ href: '/account/devices?status=revoked', locale: await getLocale() });
}

function statusMessage(
  status: string | string[] | undefined,
  t: Awaited<ReturnType<typeof getTranslations>>,
): string | null {
  const value = Array.isArray(status) ? status[0] : status;

  if (value === 'renamed') {
    return t('deviceRenamed');
  }

  if (value === 'revoked') {
    return t('deviceRevoked');
  }

  if (value === 'invalid') {
    return t('deviceInvalid');
  }

  if (value === 'rename-failed') {
    return t('renameFailed');
  }

  if (value === 'revoke-failed') {
    return t('revokeFailed');
  }

  return null;
}

async function loadDevices(userId: string) {
  return getDb()
    .select({
      id: devices.id,
      name: devices.name,
      createdAt: devices.createdAt,
      lastSeenAt: devices.lastSeenAt,
      hostname: devices.hostname,
      platform: devices.platform,
      cliVersion: devices.cliVersion,
    })
    .from(devices)
    .where(and(eq(devices.userId, userId), isNull(devices.revokedAt)))
    .orderBy(desc(devices.updatedAt))
    .limit(100);
}

export default async function AccountDevicesPage({ searchParams }: AccountDevicesPageProps) {
  const t = await getTranslations('account');
  const locale = resolveAppLocale(await getLocale());
  const back = locale === 'zh-CN' ? '/zh-CN/account/devices' : '/account/devices';
  const cookieStore = await cookies();
  const currentUser = await getCurrentBrowserUserReadOnlyFromCookie(
    cookieStore.get(GITHUB_IDENTITY_COOKIE)?.value,
  );

  if (!currentUser) {
    return (
      <main className="shell account-layout">
        <CloudNav active="account" note={t('devices')} signInReturnTo={back} />
        <header className="account-header">
          <p className="eyebrow">{t('account')}</p>
          <h1>{t('devices')}</h1>
          <p className="lead">{t('devicesSignInDescription')}</p>
          <a className="button primary" href={githubSignInHref(back)}>
            {t('signInWithGitHub')}
          </a>
        </header>
      </main>
    );
  }

  const [devicesList, params] = await Promise.all([loadDevices(currentUser.user.id), searchParams]);
  const notice = statusMessage(params?.status, t);
  const timeZone = currentUser.user.timezone || 'UTC';
  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  });
  const dateLabel = (value: Date | null) =>
    value ? <time dateTime={value.toISOString()}>{dates.format(value)}</time> : t('never');

  return (
    <main className="shell account-layout">
      <CloudNav active="account" note={t('devices')} signInReturnTo={back} />

      <header className="account-header">
        <div>
          <p className="eyebrow">{t('account')}</p>
          <h1>{t('devices')}</h1>
          <p className="lead">{t('devicesDescription')}</p>
        </div>
        <Link className="button secondary" href="/account/settings">
          {t('settings')}
        </Link>
      </header>

      {notice ? <output className="notice">{notice}</output> : null}

      <section className="table-shell" aria-label={t('authorizedDevices')}>
        {devicesList.length > 0 ? (
          <div className="devices">
            <p className="help">{t('deviceZone', { timeZone })}</p>
            {devicesList.map((device) => {
              const name = device.name || t('nowcodingCli');
              const meta = [
                device.hostname,
                device.platform,
                device.cliVersion && `CLI ${device.cliVersion}`,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <details className="linked-device" key={device.id}>
                  <summary>
                    <span className="device-name">
                      <strong>{name}</strong>
                      {meta ? <small>{meta}</small> : null}
                    </span>
                    <span className="device-time">
                      <small>{t('lastSeen')}</small>
                      {dateLabel(device.lastSeenAt)}
                    </span>
                    <span className="device-time">
                      <small>{t('created')}</small>
                      {dateLabel(device.createdAt)}
                    </span>
                    <span className="device-manage">
                      {t('manageDevice')} <span aria-hidden="true">＋</span>
                    </span>
                  </summary>
                  <div className="device-tools">
                    <form action={renameDevice}>
                      <input name="id" type="hidden" value={device.id} />
                      <label className="field">
                        <span>{t('deviceName')}</span>
                        <input defaultValue={name} maxLength={80} name="name" required />
                      </label>
                      <SubmitButton className="button secondary" pendingLabel={t('saving')}>
                        {t('rename')}
                      </SubmitButton>
                    </form>
                    <form action={revokeDevice}>
                      <input name="id" type="hidden" value={device.id} />
                      <p className="help">{t('revokeHelp')}</p>
                      <SubmitButton className="danger-button" pendingLabel={t('revoking')}>
                        {t('revoke')}
                      </SubmitButton>
                    </form>
                  </div>
                </details>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <h2>{t('noDevicesConnected')}</h2>
            <p>{t('noDevicesDescription')}</p>
            <Link className="button primary" href="/onboarding">
              {t('addDevice')}
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
