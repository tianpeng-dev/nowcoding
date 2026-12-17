import { MAGPIE_INSTALL, readmeCardMarkdown } from '@nowcoding/badge';
import { cardStyles, resolveStyle } from '@nowcoding/badge/card';
import { getCloudUrl } from '@nowcoding/cloud-core';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import { resolveAppLocale } from '../../i18n/routing';
import { currentBrowserAccount, githubSignInHref } from '../../lib/browser-session';
import { loadOnboardingData } from '../../lib/onboarding-data';
import { buildCardShareUrls } from '../../lib/profile-urls';
import { Arrow } from '../components/brand';
import CloudNav from '../components/cloud-nav';
import CopyLinkButton from './copy-link-button';
import { joinArenaFromOnboarding, leaveArenaFromOnboarding } from './onboarding-actions';

export const dynamic = 'force-dynamic';
const magpieCommand = 'magpie plugin add npm:magpie-nowcoding';
const cliCommands = 'npm install -g nowcoding\nnowcoding login\nnowcoding sync';

export default async function OnboardingPage({
  searchParams,
}: { searchParams: Promise<{ style?: string; status?: string }> }) {
  const [t, s, locale, params, current] = await Promise.all([
    getTranslations('onboarding'),
    getTranslations('studio'),
    getLocale(),
    searchParams,
    currentBrowserAccount(),
  ]);
  const user = current?.user;
  const username = user?.username ?? current?.identity.githubLogin ?? '';
  const data = user
    ? await loadOnboardingData(user.id, username, undefined, getCloudUrl(), user.timezone ?? 'UTC')
    : null;
  const style = resolveStyle(params?.style, user?.cardStyle);
  const language = resolveAppLocale(locale);
  const styleName = cardStyles.find((item) => item.id === style)?.name[language] ?? style;
  const links = buildCardShareUrls(username, style);
  const paused = !!(user?.profilePausedAt || user?.hiddenAt);
  const ready = !!(data?.usage.hasUsage || user?.nowText) && !paused;
  const copy = { copiedLabel: s('copied'), failedLabel: s('copyManually') };
  const back = `${language === 'zh-CN' ? '/zh-CN' : ''}/onboarding?style=${style}`;
  return (
    <main className="shell">
      <CloudNav hideLogin active="account" signInReturnTo="/onboarding" />
      <div className="onboarding">
        <header className="page-head">
          <div>
            <p className="eyebrow">{user ? `@${username}` : s('category')}</p>
            <h1>{paused ? s('paused') : ready ? s('manage') : s('createHeading')}</h1>
            <p className="lead">
              {paused ? s('pauseHelp') : ready ? s('styleHint') : s('setupDescription')}
            </p>
          </div>
        </header>
        <section className="split">
          <div className="stack">
            <img
              alt={ready ? s('preview') : s('sampleAlt')}
              src={ready ? links.card : `/cards/preview/${style}`}
              width="800"
              height="330"
              className="preview"
            />
            <div className="row spread">
              <div className="tabs" aria-label={s('styles')}>
                {cardStyles.map((item) => (
                  <Link
                    className="tab"
                    key={item.id}
                    href={{ pathname: '/onboarding', query: { style: item.id } }}
                    scroll={false}
                    aria-current={item.id === style ? 'page' : undefined}
                  >
                    {item.name[language]}
                  </Link>
                ))}
              </div>
              {!ready ? <span className="caption">{s('sample')}</span> : null}
            </div>
          </div>
          <div className="stack">
            {ready ? (
              <div className="stack">
                <h2>{s('shareTitle')}</h2>
                <div className="row">
                  <CopyLinkButton
                    {...copy}
                    label={s('copyGithub')}
                    primary
                    value={readmeCardMarkdown(links.card)}
                  />
                  <Link className="button" href={{ pathname: `/u/${username}`, query: { style } }}>
                    {s('openProfile')}
                  </Link>
                </div>
                <p className="help">{s('readmeHint')}</p>
              </div>
            ) : paused ? null : (
              <>
                <ol className="setup-list">
                  <li>{s('setupTools')}</li>
                  <li>{s('setupSync')}</li>
                  <li>{s('setupCopy', { style: styleName })}</li>
                </ol>
                <div className="row">
                  <a className="button primary" href={MAGPIE_INSTALL}>
                    {s('install')} <Arrow external />
                  </a>
                  <span className="help">{s('anonymous')}</span>
                </div>
                <p className="help">{s('privacyHelp')}</p>
              </>
            )}
            {current ? (
              <Link
                className="quiet-link"
                href={{ pathname: '/account/settings', query: { style } }}
              >
                {s('customize')} <Arrow />
              </Link>
            ) : (
              <div className="row">
                <span className="help">{s('already')}</span>
                <a className="link" href={githubSignInHref(back)}>
                  {s('signIn')}
                </a>
              </div>
            )}
          </div>
        </section>
        {data ? (
          <section className="onboard-details stack">
            <div className="row spread">
              <h2>{s('technical')}</h2>
              <Link className="link" href="/account/devices">
                {t('device')}
              </Link>
            </div>
            <dl className="profile-facts">
              <div>
                <dt>{t('device')}</dt>
                <dd>{data.device?.name ?? t('missing')}</dd>
              </div>
              <div>
                <dt>{t('firstSync')}</dt>
                <dd>{data.usage.hasUsage ? t('received') : t('pending')}</dd>
              </div>
              <div>
                <dt>{t('tokens7d')}</dt>
                <dd>{data.usage.totalTokens7d.toLocaleString(locale)}</dd>
              </div>
              <div>
                <dt>{t('automaticSync')}</dt>
                <dd>{data.automaticSync.enabled ? t('enabled') : t('notEnabledYet')}</dd>
              </div>
            </dl>
            <div className="row spread">
              <div>
                <h3>
                  {t('arena')} · {data.arena.joined ? t('joined') : t('notJoined')}
                </h3>
                <p className="help">{t('arenaHelp')}</p>
              </div>
              <form action={data.arena.joined ? leaveArenaFromOnboarding : joinArenaFromOnboarding}>
                <input name="style" type="hidden" value={style} />
                <button className="button" type="submit">
                  {data.arena.joined ? t('leaveArena') : t('joinArena')}
                </button>
              </form>
            </div>
            {params.status === 'arena-joined' || params.status === 'arena-left' ? (
              <output className="notice">
                {params.status === 'arena-joined' ? t('arenaJoined') : t('arenaLeft')}
              </output>
            ) : null}
          </section>
        ) : null}
        <details className="history">
          <summary>{s('terminal')}</summary>
          <div className="stack">
            {[
              [s('fallback'), magpieCommand],
              [s('cli'), cliCommands],
              [t('automaticSync'), 'nowcoding daemon install\nnowcoding daemon start'],
            ].map(([label, value]) => (
              <div key={label}>
                <h3>{label}</h3>
                <div className="row spread command">
                  <pre>{value}</pre>
                  <CopyLinkButton {...copy} label={s('copy')} value={value ?? ''} />
                </div>
              </div>
            ))}
          </div>
        </details>
      </div>
    </main>
  );
}
