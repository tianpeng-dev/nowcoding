import { sourceName } from '@nowcoding/badge/card';
import { leaderboardQuerySchema } from '@nowcoding/core/cloud';
import { readLeaderboard } from '../../lib/leaderboard-data';
import { loadLiveBuilderRows } from '../../lib/now-feed';

import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import CloudNav from '../components/cloud-nav';

export const dynamic = 'force-dynamic';

type LeaderboardPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

async function loadLeaderboard(params: Record<string, string | string[] | undefined>) {
  const query = leaderboardQuerySchema.safeParse(params);
  return readLeaderboard(query.success ? query.data : leaderboardQuerySchema.parse({}));
}

function leaderboardHref(range: string, metric: string, scope: string): string {
  const params = new URLSearchParams({ range, metric, scope });
  return `/leaderboard?${params.toString()}`;
}

function metricLabel(metric: string, t: Awaited<ReturnType<typeof getTranslations>>): string {
  if (metric === 'active_time') {
    return t('metricActiveTime');
  }

  if (metric === 'streak') {
    return t('metricStreak');
  }

  if (metric === 'time_saved') {
    return t('metricTimeSaved');
  }

  return t('metricTokens');
}

export default async function LeaderboardPage({ searchParams }: LeaderboardPageProps) {
  const params = (await searchParams) ?? {};
  const [leaderboard, t, people, s] = await Promise.all([
    loadLeaderboard(params),
    getTranslations('leaderboard'),
    loadLiveBuilderRows(),
    getTranslations('studio'),
  ]);

  return (
    <main className="shell">
      <CloudNav active="arena" note={t('tableLabel')} signInReturnTo="/leaderboard" />

      <header className="page-head">
        <div>
          <p className="eyebrow">{t('title')}</p>
          <h1>{t('headline')}</h1>
          <p className="lead">{t('description')}</p>
        </div>
        <div className="hero-actions">
          <Link className="button primary" href="/onboarding">
            {t('joinArena')}
          </Link>
        </div>
      </header>

      {people.length ? (
        <section className="discover stack">
          <h2>{s('recent')}</h2>
          <div className="people">
            {people.map((person) => (
              <Link key={person.username} href={`/u/${person.username}`}>
                <span className={person.live ? 'status live' : 'status'}>
                  <span className="dot" />
                  {person.name}
                </span>
                <span className="help">{person.note || sourceName(person.source)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      <p className="help">
        {t('updated')}{' '}
        <time dateTime={leaderboard.generatedAt}>
          {leaderboard.generatedAt.slice(0, 16).replace('T', ' ')} UTC
        </time>
      </p>
      <section className="table-shell" aria-label={t('tableLabel')}>
        <div className="table-toolbar">
          <div className="tabs">
            {['30d', '7d', '1d'].map((range) => (
              <Link
                aria-current={leaderboard.range === range ? 'page' : undefined}
                className={`tab ${leaderboard.range === range ? 'active' : ''}`}
                href={leaderboardHref(range, leaderboard.metric, leaderboard.scope) as Route}
                key={range}
              >
                {range.toUpperCase()}
              </Link>
            ))}
            {['tokens', 'active_time', 'streak'].map((metric) => (
              <Link
                aria-current={leaderboard.metric === metric ? 'page' : undefined}
                className={`tab ${leaderboard.metric === metric ? 'active' : ''}`}
                href={leaderboardHref(leaderboard.range, metric, leaderboard.scope) as Route}
                key={metric}
              >
                {metricLabel(metric, t)}
              </Link>
            ))}
          </div>
          <span className="pill">{t('optInDiscovery')}</span>
        </div>
        {leaderboard.entries.length > 0 ? (
          <div className="leaderboard-list">
            {leaderboard.entries.map((entry) => (
              <Link
                className="leaderboard-row"
                href={`/u/${encodeURIComponent(entry.username)}`}
                key={`${entry.rank}-${entry.username}`}
              >
                <span className="rank">#{entry.rank}</span>
                {entry.avatarUrl ? (
                  <img alt="" height="40" src={entry.avatarUrl} width="40" />
                ) : (
                  <span className="avatar-fallback">
                    {entry.username.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="leaderboard-user">
                  <strong>{entry.username}</strong>
                  <span>{leaderboard.scope}</span>
                </span>
                <span className="leaderboard-score">{entry.publicValue}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>{t('emptyTitle')}</h2>
            <p>{t('emptyDescription')}</p>
            <a className="button primary" href="/onboarding">
              {t('confirmCliDevice')}
            </a>
          </div>
        )}
      </section>
    </main>
  );
}
