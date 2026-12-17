import { PROJECT_REPOSITORY } from '@nowcoding/badge';
import { cardStyles } from '@nowcoding/badge/card';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import { resolveAppLocale } from '../../i18n/routing';
import { currentBrowserAccount } from '../../lib/browser-session';
import { getPublicProfileUser } from '../../lib/profile-data';
import { Arrow } from '../components/brand';
import CloudNav from '../components/cloud-nav';

export default async function CardStore({
  searchParams,
}: { searchParams: Promise<{ user?: string }> }) {
  const [locale, t, s, query, account] = await Promise.all([
    getLocale(),
    getTranslations('cardStore'),
    getTranslations('studio'),
    searchParams,
    currentBrowserAccount(),
  ]);
  const lang = resolveAppLocale(locale);
  const username =
    typeof query.user === 'string'
      ? query.user.trim().replace(/^@/, '')
      : (account?.user.username ?? '');
  const profile = /^[a-z\d][a-z\d-]{0,38}$/i.test(username)
    ? await getPublicProfileUser(username.toLowerCase())
    : null;
  return (
    <main className="shell">
      <CloudNav active="cards" signInReturnTo="/cards" />
      <header className="page-head">
        <div>
          <h1>{t('title')}</h1>
          <p className="lead">{t('description')}</p>
        </div>
        <a className="button" href={`${PROJECT_REPOSITORY}/blob/main/docs/card-templates.md`}>
          {t('submit')} <Arrow external />
        </a>
      </header>
      <form className="row lookup">
        <label className="sr-only" htmlFor="user">
          {t('username')}
        </label>
        <input
          id="user"
          name="user"
          defaultValue={username}
          placeholder={t('username')}
          maxLength={40}
          required
        />
        <button className="button" type="submit">
          {t('previewProfile')}
        </button>
        <span className="help">
          {profile
            ? t('previewFor', { username: profile.username })
            : username
              ? t('profileMissing')
              : t('sample')}
        </span>
      </form>
      <ul className="style-grid">
        {cardStyles.map(({ id, name, description, author }) => {
          const view = {
            pathname: profile ? `/u/${profile.username}` : '/onboarding',
            query: { style: id },
          };
          return (
            <li key={id}>
              <Link className="image-link" href={view}>
                <img
                  src={
                    profile
                      ? `/u/${encodeURIComponent(profile.username)}/card.svg?style=${id}`
                      : `/cards/preview/${id}`
                  }
                  alt={name[lang]}
                  className="preview"
                  width="800"
                  height="330"
                  loading="lazy"
                />
              </Link>
              <div className="row spread">
                <h2>{name[lang]}</h2>
                <Link className="quiet-link" href={view}>
                  {profile ? t('useStyle') : s('myStyle')} <Arrow />
                </Link>
              </div>
              <p className="help">{description[lang]}</p>
              <a className="caption" href={`https://github.com/${author}`}>
                @{author} · MIT
              </a>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
