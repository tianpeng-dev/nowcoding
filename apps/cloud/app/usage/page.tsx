import { sourceName } from '@nowcoding/badge/card';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import { currentBrowserAccount, githubSignInHref } from '../../lib/browser-session';
import { formatTokenTotal, getProfileSnapshot } from '../../lib/profile-data';
import CloudNav from '../components/cloud-nav';

export const dynamic = 'force-dynamic';

export default async function UsagePage() {
  const [t, current, s] = await Promise.all([
    getTranslations('usage'),
    currentBrowserAccount(),
    getTranslations('studio'),
  ]);
  if (!current)
    return (
      <main className="shell">
        <CloudNav note={t('title')} hideLogin />
        <header className="page-head">
          <div>
            <p className="eyebrow">{t('title')}</p>
            <h1>{t('signInRequired')}</h1>
            <p className="lead">{t('signInDescription')}</p>
          </div>
          <a className="button primary" href={githubSignInHref('/usage')}>
            {t('signInWithGitHub')}
          </a>
        </header>
      </main>
    );

  const { user } = current;
  const username = user.username ?? current.identity.githubLogin;
  const timezone = user.timezone ?? 'UTC';
  const paused = !!(user.profilePausedAt || user.hiddenAt);
  // Only the owner can read this summary, including while their card is paused.
  const { stats, now } = await getProfileSnapshot({ ...user, username, timezone }, '30d');
  const active = stats.sparkline.filter((day) => day.totalTokens !== '0').length;
  const visible = !paused && (!!user.nowText || stats.totalTokens !== '0' || !!now.lastActiveAt);
  return (
    <main className="shell">
      <CloudNav active="account" note={t('title')} signInReturnTo="/usage" />
      <header className="page-head">
        <div>
          <p className="eyebrow">@{username}</p>
          <h1>{t('headline')}</h1>
          <p className="lead">{t('description')}</p>
        </div>
        {visible ? (
          <Link className="button" href={`/u/${username}`}>
            {t('viewPublicPresence')}
          </Link>
        ) : (
          <Link className="button" href={paused ? '/account/settings' : '/onboarding'}>
            {paused ? t('accountSettings') : s('create')}
          </Link>
        )}
      </header>
      <section className="profile-grid" aria-label={t('signedInSummary')}>
        <div className="profile-metric primary">
          <span className="metric-label">{t('tokens30d')}</span>
          <strong>{formatTokenTotal(stats.totalTokens)}</strong>
          <span>{stats.topModel ?? t('noModelYet')}</span>
        </div>
        <div className="profile-metric">
          <span className="metric-label">{t('today')}</span>
          <strong>{formatTokenTotal(now.todayTokens)}</strong>
          <span>{timezone}</span>
        </div>
        <div className="profile-metric">
          <span className="metric-label">{t('active')}</span>
          <strong>{t('streakDays', { count: active })}</strong>
          <span>{sourceName(stats.topSource) || t('noSourceYet')}</span>
        </div>
        <div className="profile-metric">
          <span className="metric-label">{t('streak')}</span>
          <strong>{t('streakDays', { count: stats.streak })}</strong>
          <span>{t('daysThroughToday')}</span>
        </div>
      </section>
      <div className="row spread profile-panel">
        <p className="help">{paused ? s('paused') : s('estimate', { zone: timezone })}</p>
        <Link className="link" href="/account/settings">
          {s('privacy')}
        </Link>
      </div>
    </main>
  );
}
