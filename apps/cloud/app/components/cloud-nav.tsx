import { PROJECT_REPOSITORY } from '@nowcoding/badge';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import { currentBrowserAccount, githubSignInHref } from '../../lib/browser-session';
import { Mark } from './brand';
import LanguageToggle from './language-toggle';
import ThemeToggle from './theme-toggle';

export default async function CloudNav({
  active,
  signInReturnTo = '/',
  hideLogin = false,
}: {
  active?: 'account' | 'arena' | 'cards' | 'home';
  note?: string;
  signInReturnTo?: string;
  hideLogin?: boolean;
}) {
  const [account, t, locale] = await Promise.all([
    currentBrowserAccount(),
    getTranslations('nav'),
    getLocale(),
  ]);
  const back =
    locale === 'zh-CN' ? `/zh-CN${signInReturnTo === '/' ? '' : signInReturnTo}` : signInReturnTo;
  return (
    <nav className="nav" aria-label={t('primaryNavigation')}>
      <Link className="brand" href="/">
        <Mark />
        NowCoding
      </Link>
      <div className="nav-links">
        <Link aria-current={active === 'cards' ? 'page' : undefined} href="/cards">
          {t('cardStore')}
        </Link>
        <Link aria-current={active === 'arena' ? 'page' : undefined} href="/leaderboard">
          {t('leaderboard')}
        </Link>
        <a href={PROJECT_REPOSITORY}>GitHub</a>
      </div>
      <div className="nav-actions">
        <LanguageToggle />
        <ThemeToggle />
        {account ? (
          <Link className="nav-account" href="/account/settings">
            {account.user.username ? `@${account.user.username}` : t('account')}
          </Link>
        ) : hideLogin ? null : (
          <a className="nav-account" href={githubSignInHref(back)}>
            {t('signInWithGitHub')}
          </a>
        )}
      </div>
    </nav>
  );
}
