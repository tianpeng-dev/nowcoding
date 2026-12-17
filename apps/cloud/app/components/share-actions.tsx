'use client';

import { readmeCardMarkdown } from '@nowcoding/badge';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import CopyLinkButton from '../onboarding/copy-link-button';

export default function ShareActions({
  profile,
  card,
  png,
  badges,
  username,
}: {
  profile: string;
  card: string;
  png: string;
  badges: Record<string, string>;
  username: string;
}) {
  const t = useTranslations('studio');
  const [native, setNative] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [badge, setBadge] = useState('week');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setNative(typeof navigator.share === 'function'), []);
  const url = encodeURIComponent(profile);
  const copyProps = { copiedLabel: t('copied'), failedLabel: t('copyManually') };
  const markdown = readmeCardMarkdown(card);
  return (
    <section className="share-actions" aria-label={t('shareTitle')}>
      <div className="row">
        <CopyLinkButton primary label={t('copyGithub')} value={markdown} {...copyProps} />
        <CopyLinkButton label={t('copyLink')} value={profile} {...copyProps} />
        <a href={png} className="button" download={`nowcoding-${username}.png`}>
          {t('download')}
        </a>
      </div>
      <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
        <summary>{t('more')}</summary>
        <div className="stack">
          <div className="row">
            {native ? (
              <button
                type="button"
                className="button"
                onClick={async () => {
                  try {
                    await navigator.share({ title: `@${username} · NowCoding`, url: profile });
                  } catch (error) {
                    if (!(error instanceof DOMException && error.name === 'AbortError'))
                      setFallback(true);
                  }
                }}
              >
                {t('native')}
              </button>
            ) : null}
            <a href={card} className="link">
              {t('openSvg')}
            </a>
            <a
              className="link"
              href={`https://twitter.com/intent/tweet?url=${url}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              X / Twitter
            </a>
            <a
              className="link"
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${url}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              LinkedIn
            </a>
            <a
              className="link"
              href={`https://www.facebook.com/sharer/sharer.php?u=${url}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              Facebook
            </a>
          </div>
          {fallback ? (
            <input
              value={profile}
              readOnly
              aria-label={t('copyLink')}
              onFocus={(event) => event.currentTarget.select()}
            />
          ) : null}
          <label className="field">
            <span>{t('embed')}</span>
            <textarea
              value={markdown}
              rows={3}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <div className="row">
            <select
              aria-label={t('badge')}
              value={badge}
              onChange={(event) => setBadge(event.target.value)}
            >
              {Object.keys(badges).map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
            {expanded ? (
              <img className="badge-preview" src={badges[badge]} alt={badge} height={28} />
            ) : null}
            <CopyLinkButton
              label={t('badge')}
              value={readmeCardMarkdown(badges[badge] ?? '')}
              {...copyProps}
            />
          </div>
          <p className="help">{t('readmeHint')}</p>
        </div>
      </details>
    </section>
  );
}
