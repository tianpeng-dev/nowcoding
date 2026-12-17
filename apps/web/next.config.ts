import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@nowcoding/core', '@nowcoding/db', '@nowcoding/badge'],
  serverExternalPackages: ['@resvg/resvg-js'],
  outputFileTracingIncludes: {
    '/**/card.png': ['./.card-fonts/*.ttf'],
    '/card.png': ['./.card-fonts/*.ttf'],
  },
  typedRoutes: true,
};

export default withNextIntl(config);
