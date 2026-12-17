'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

const MAX_STATUS_ATTEMPTS = 20;
const POLL_INTERVAL_MS = 1_500;
type DisplayState = 'checking' | 'ready' | 'unavailable';

type CliDeviceStatus = {
  status: 'confirmed' | 'claimed';
  account: {
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  device: {
    id: string | null;
    name: string;
    claimed: boolean;
  };
  arenaJoined: boolean;
};

export default function DeviceStatusClient() {
  const t = useTranslations('deviceLogin');
  const [status, setStatus] = useState<CliDeviceStatus | null>(null);
  const [displayState, setDisplayState] = useState<DisplayState>('checking');

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function load(attempt: number) {
      try {
        const response = await fetch('/api/auth/cli/status', {
          cache: 'no-store',
          credentials: 'same-origin',
        });

        if (cancelled) {
          return;
        }

        if (!response.ok) {
          setDisplayState('unavailable');
          return;
        }

        const nextStatus = (await response.json()) as CliDeviceStatus;
        setStatus(nextStatus);

        if (nextStatus.device.claimed || nextStatus.status === 'claimed') {
          setDisplayState('ready');
          return;
        }
      } catch {
        // A missing status cookie or transient network error is safe to treat as
        // pending. The terminal remains the source of truth for device token save.
      }

      if (cancelled) {
        return;
      }

      if (attempt >= MAX_STATUS_ATTEMPTS) {
        setDisplayState('unavailable');
        return;
      }

      timer = setTimeout(() => void load(attempt + 1), POLL_INTERVAL_MS);
    }

    void load(1);

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, []);

  return (
    <section aria-label={t('connection')} className="device-summary">
      {status ? (
        <dl>
          <div className="fact">
            <dt>{t('account')}</dt>
            <dd>@{status.account.username}</dd>
          </div>
          <div className="fact">
            <dt>{t('device')}</dt>
            <dd>{status.device.name || 'NowCoding'}</dd>
          </div>
        </dl>
      ) : null}
      <output className="help">
        {displayState === 'ready'
          ? t('claimed')
          : displayState === 'checking'
            ? t('checking')
            : t('unavailable')}
      </output>
    </section>
  );
}
