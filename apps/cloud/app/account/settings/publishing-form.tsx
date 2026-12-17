'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { PublishingOptions } from '../../../lib/publishing';

export default function PublishingForm({
  initial,
  styles,
  moderated,
  zones,
}: {
  initial: PublishingOptions;
  styles: { id: string; name: string }[];
  moderated: boolean;
  zones: string[];
}) {
  const t = useTranslations('studio');
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<'pending' | 'done' | 'error' | null>(null);
  function edit(change: Partial<PublishingOptions>) {
    setStatus(null);
    setValue((current) => ({ ...current, ...change }));
  }
  return (
    <form
      className="publishing"
      onSubmit={async (e) => {
        e.preventDefault();
        setStatus('pending');
        try {
          const response = await fetch('/api/account/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(value),
          });
          if (!response.ok) throw new Error();
          setStatus('done');
          router.refresh();
        } catch {
          setStatus('error');
        }
      }}
    >
      <fieldset disabled={status === 'pending'} className="stack">
        <label className="field">
          <span>{t('note')}</span>
          <textarea
            maxLength={80}
            rows={2}
            value={value.nowText}
            onChange={(e) => edit({ nowText: e.target.value.replace(/[\r\n]+/g, ' ') })}
            placeholder={t('notePlaceholder')}
          />
          <span className="help">
            {t('noteInfo')} {value.nowText.length}/80
          </span>
        </label>
        <label className="field">
          <span>{t('styles')}</span>
          <select value={value.cardStyle} onChange={(e) => edit({ cardStyle: e.target.value })}>
            {styles.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <label htmlFor="timezone">{t('zone')}</label>
          <div className="row">
            <select
              id="timezone"
              value={value.timezone}
              onChange={(e) => edit({ timezone: e.target.value })}
            >
              {[...new Set([value.timezone, ...zones])].map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </select>
            <button
              className="link"
              type="button"
              onClick={() => edit({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })}
            >
              {t('localZone')}
            </button>
          </div>
          <p className="help">{t('zoneHelp')}</p>
        </div>
        <label className="option">
          <input
            type="checkbox"
            checked={value.showLive}
            onChange={(e) => edit({ showLive: e.target.checked })}
          />
          <span>
            <strong>{t('liveSetting')}</strong>
            <span className="help">{t('liveHelp')}</span>
          </span>
        </label>
        <label className="option">
          <input
            type="checkbox"
            disabled={moderated}
            checked={!moderated && !value.paused}
            onChange={(e) => edit({ paused: !e.target.checked })}
          />
          <span>
            <strong>{t('visible')}</strong>
            <span className="help">{moderated ? t('moderated') : t('visibleHelp')}</span>
          </span>
        </label>
        <div className="row">
          <button className="button primary" type="submit">
            {status === 'pending' ? '…' : t('save')}
          </button>
          <output className={status === 'error' ? 'error' : 'help'}>
            {status === 'done' ? t('saved') : status === 'error' ? t('saveError') : ''}
          </output>
        </div>
      </fieldset>
    </form>
  );
}
