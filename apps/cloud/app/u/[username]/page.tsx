import { PROJECT_REPOSITORY, SOCIAL_HEIGHT, SOCIAL_WIDTH } from '@nowcoding/badge';
import { cardStyles, renderShareCard, resolveStyle, sourceName } from '@nowcoding/badge/card';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '../../../i18n/navigation';
import { resolveAppLocale } from '../../../i18n/routing';
import { currentBrowserAccount } from '../../../lib/browser-session';
import { profileCardData } from '../../../lib/profile-card';
import {
  formatTokenTotal,
  getProfileSnapshot,
  getPublicProfileUser,
} from '../../../lib/profile-data';
import { buildCardShareUrls, buildOfficialProfileUrls } from '../../../lib/profile-urls';
import { Arrow } from '../../components/brand';
import CloudNav from '../../components/cloud-nav';
import ShareActions from '../../components/share-actions';
import { ActivityHistory } from './activity-history';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ style?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ username }, query, t] = await Promise.all([
    params,
    searchParams,
    getTranslations('studio'),
  ]);
  const user = await getPublicProfileUser(username);
  if (!user) return { robots: { index: false, follow: false } };
  const urls = buildCardShareUrls(username, resolveStyle(query.style, user.cardStyle));
  const title = `@${username} · NowCoding`;
  const description =
    user.nowText || t('socialDescription', { name: user.displayName || username });
  const image = {
    url: urls.png,
    width: SOCIAL_WIDTH,
    height: SOCIAL_HEIGHT,
    type: 'image/png',
    alt: title,
  };
  return {
    title,
    description,
    openGraph: { title, description, url: urls.profile, type: 'website', images: [image] },
    twitter: { title, description, card: 'summary_large_image', images: [image] },
  };
}

export default async function UserProfilePage({ params, searchParams }: Props) {
  const [{ username }, query, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations('studio'),
  ]);
  const user = await getPublicProfileUser(username);
  if (!user) notFound();
  const [snapshot, account] = await Promise.all([
    getProfileSnapshot(user),
    currentBrowserAccount(),
  ]);
  const isOwner = account?.user.id === user.id;
  const style = resolveStyle(query.style, user.cardStyle);
  const { stats, now } = snapshot;
  const data = profileCardData(user, stats, now);
  const active = stats.sparkline.filter((d) => d.totalTokens !== '0').length;
  const name = user.displayName || user.username;
  const live = now.status === 'active';
  const elapsed = now.lastActiveAt ? Date.parse(now.generatedAt) - Date.parse(now.lastActiveAt) : 0;
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
  const ago =
    elapsed >= 86400000
      ? relative.format(-Math.floor(elapsed / 86400000), 'day')
      : elapsed >= 3600000
        ? relative.format(-Math.floor(elapsed / 3600000), 'hour')
        : relative.format(-Math.max(1, Math.floor(elapsed / 60000)), 'minute');
  const last = now.lastActiveAt
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: user.timezone,
      }).format(new Date(now.lastActiveAt))
    : '';
  const styled = buildCardShareUrls(username, style);
  const { badges } = buildOfficialProfileUrls(username);
  const encoded = encodeURIComponent(username);
  const image = `data:image/svg+xml;base64,${Buffer.from(renderShareCard(data, style)).toString('base64')}`;
  return (
    <main className="shell">
      <CloudNav signInReturnTo={`/u/${encoded}?style=${style}`} />
      <div className="profile-view">
        <header className="page-head">
          <div className="identity">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" width={64} height={64} /> : null}
            <div>
              <h1>{name}</h1>
              <p className="help">@{username}</p>
            </div>
          </div>
          {isOwner ? (
            <Link
              className="button primary"
              href={{ pathname: '/account/settings', query: { style } }}
            >
              {t('customize')} <Arrow />
            </Link>
          ) : (
            <Link className="button primary" href={{ pathname: '/onboarding', query: { style } }}>
              {t('useStyle')} <Arrow />
            </Link>
          )}
        </header>
        <div className="profile-body">
          <section className="presence">
            {user.showLive && now.lastActiveAt ? (
              <p className={live ? 'status live' : 'status'}>
                <span className="dot" />
                {live ? t('now') : t('activeAgo', { ago })}
                {now.currentSource ? ` · ${sourceName(now.currentSource)}` : null}
              </p>
            ) : null}
            {user.nowText ? <h2>{user.nowText}</h2> : null}
            <p className="activity-line">
              {active ? t('activityLabel', { count: active }) : t('quietWeek')}
            </p>
            {last ? (
              <p className="help">
                {last} · {user.timezone}
              </p>
            ) : null}
            <p className="help">
              {data.tokens} tokens{stats.streak ? ` · ${t('streak', { count: stats.streak })}` : ''}
            </p>
          </section>
          <section className="profile-sharing">
            <a className="image-link" href={PROJECT_REPOSITORY}>
              <img
                alt={`${name} · NowCoding`}
                width="800"
                height="330"
                src={image}
                className="preview"
              />
            </a>
            <div className="row spread style-bar">
              <div className="tabs" aria-label={t('styles')}>
                {cardStyles.map((item) => (
                  <Link
                    key={item.id}
                    className="tab"
                    aria-current={item.id === style ? 'page' : undefined}
                    href={{ pathname: `/u/${encoded}`, query: { style: item.id } }}
                    scroll={false}
                  >
                    {item.name[resolveAppLocale(locale)]}
                  </Link>
                ))}
              </div>
              <Link className="quiet-link" href={{ pathname: '/cards', query: { user: username } }}>
                {t('styles')} <Arrow />
              </Link>
            </div>
            <ShareActions {...styled} badges={badges} username={username} />
          </section>
        </div>
        <ActivityHistory
          username={username}
          days={stats.sparkline}
          timezone={user.timezone}
          total={formatTokenTotal(stats.totalTokens)}
        />
      </div>
    </main>
  );
}
