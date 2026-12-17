import { getRequestConfig } from 'next-intl/server';
import { headers } from 'next/headers';
import { REQUEST_LOCALE_HEADER, resolveAppLocale } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = resolveAppLocale(requested ?? (await headers()).get(REQUEST_LOCALE_HEADER));

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
