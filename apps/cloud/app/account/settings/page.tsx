import { cardStyles, resolveStyle } from '@nowcoding/badge/card';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../../i18n/navigation';
import { resolveAppLocale } from '../../../i18n/routing';
import { currentBrowserAccount, githubSignInHref } from '../../../lib/browser-session';
import { getPublicProfileUser } from '../../../lib/profile-data';
import { Arrow } from '../../components/brand';
import CloudNav from '../../components/cloud-nav';
import PublishingForm from './publishing-form';

export const dynamic = 'force-dynamic';

export default async function AccountSettingsPage({
  searchParams,
}: { searchParams: Promise<{ style?: string }> }) {
  const [t, s, current, locale, query] = await Promise.all([
    getTranslations('account'),
    getTranslations('studio'),
    currentBrowserAccount(),
    getLocale(),
    searchParams,
  ]);
  const lang = resolveAppLocale(locale);
  const back = `${lang === 'zh-CN' ? '/zh-CN' : ''}/account/settings${query.style ? `?style=${resolveStyle(query.style)}` : ''}`;
  if (!current)
    return (
      <main className="shell">
        <CloudNav active="account" hideLogin />
        <header className="account-header">
          <h1>{s('privacy')}</h1>
          <p className="lead">{s('ownerHelp')}</p>
          <a className="button primary" href={githubSignInHref(back)}>
            {s('signIn')} <Arrow />
          </a>
        </header>
      </main>
    );
  const { user } = current;
  const username = user.username ?? current.identity.githubLogin;
  const paused = !!(user.profilePausedAt || user.hiddenAt);
  const isPublic = !paused && !!(await getPublicProfileUser(username));
  const style = resolveStyle(query.style, user.cardStyle);
  return (
    <main className="shell">
      <CloudNav active="account" />
      <div className="account-view">
        <header className="page-head">
          <div>
            <p className="eyebrow">@{username}</p>
            <h1>{s('privacy')}</h1>
            <p className="lead">{s('ownerHelp')}</p>
          </div>
          {isPublic ? (
            <Link className="button" href={`/u/${username}`}>
              {s('myProfile')} <Arrow />
            </Link>
          ) : paused ? (
            <p className="pill">{s('paused')}</p>
          ) : (
            <Link className="button" href={{ pathname: '/onboarding', query: { style } }}>
              {s('create')} <Arrow />
            </Link>
          )}
        </header>
        <section className="account-grid">
          <PublishingForm
            zones={['UTC', ...Intl.supportedValuesOf('timeZone')]}
            moderated={!!user.hiddenAt}
            styles={cardStyles.map((item) => ({ id: item.id, name: item.name[lang] }))}
            initial={{
              paused: !!user.profilePausedAt,
              showLive: user.showLive ?? true,
              nowText: user.nowText ?? '',
              timezone: user.timezone ?? 'UTC',
              cardStyle: style,
            }}
          />
          <aside className="stack">
            <h2>{user.displayName || username}</h2>
            <Link className="link" href={{ pathname: '/onboarding', query: { style } }}>
              {s('setupDetails')}
            </Link>
            <Link className="link" href="/account/devices">
              {t('devices')}
            </Link>
            <Link className="link" href="/usage">
              {s('activity')}
            </Link>
            <form action="/api/auth/sign-out" method="post">
              <button type="submit" className="button">
                {t('signOut')}
              </button>
            </form>
          </aside>
        </section>
      </div>
    </main>
  );
}
