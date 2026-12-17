import { MAGPIE_INSTALL, PROJECT_REPOSITORY } from '@nowcoding/badge';
import { cardStyles } from '@nowcoding/badge/card';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../i18n/navigation';
import { resolveAppLocale } from '../i18n/routing';
import { Arrow, Mark } from './components/brand';
import { HomeIntro } from './components/card-stage';
import CloudNav from './components/cloud-nav';
export const dynamic = 'force-dynamic';

export default async function CloudHomePage() {
  const [t, locale] = await Promise.all([getTranslations('studio'), getLocale()]);
  return (
    <main className="shell homepage">
      <CloudNav active="home" />
      <HomeIntro
        styles={cardStyles.map(({ id, name }) => ({ id, name: name[resolveAppLocale(locale)] }))}
      />
      <section className="steps" aria-label={t('how')}>
        <ol>
          {(['local', 'publish', 'share'] as const).map((key, index) => (
            <li key={key}>
              <span className="sequence">0{index + 1}</span>
              <h2>{t(key)}</h2>
              <p>{t(`${key}Detail`)}</p>
            </li>
          ))}
        </ol>
        <div className="row install-links">
          <a className="quiet-link" href={MAGPIE_INSTALL}>
            {t('install')} <Arrow external />
          </a>
          <Link className="quiet-link" href="/cards">
            {t('styles')} <Arrow />
          </Link>
        </div>
      </section>
      <footer className="row spread">
        <span className="row">
          <Mark /> NowCoding
        </span>
        <div className="row">
          <a href={PROJECT_REPOSITORY}>GitHub</a>
          <Link href="/leaderboard">{t('recent')}</Link>
          <a href={`${PROJECT_REPOSITORY}/blob/main/docs/card-templates.md`}>{t('contribute')}</a>
          <Link href="/account/settings">{t('privacy')}</Link>
        </div>
      </footer>
    </main>
  );
}
