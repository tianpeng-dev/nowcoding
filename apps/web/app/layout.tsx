import { getEnv } from '@/lib/env';
import { resolvePublicOrigin } from '@/lib/setup-status';
import type { Metadata } from 'next';
import { getLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import './globals.css';

const env = getEnv();
const siteUrl = resolvePublicOrigin({
  websiteUrl: env.NOWCODING_WEBSITE_URL,
  vercelProjectProductionUrl: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  vercelUrl: process.env.VERCEL_URL,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'NowCoding',
  description:
    'Public NowCoding profile with live coding activity, token totals, streaks, and tools.',
  openGraph: {
    title: 'NowCoding public profile',
    description:
      'Live coding activity, token totals, streaks, and tools from a public NowCoding profile.',
    images: [
      {
        url: '/card.png',
        type: 'image/png',
        width: 1200,
        height: 630,
        alt: 'NowCoding activity card',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NowCoding public profile',
    description:
      'Live coding activity, token totals, streaks, and tools from a public NowCoding profile.',
    images: ['/card.png'],
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
