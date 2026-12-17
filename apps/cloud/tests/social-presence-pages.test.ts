import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { publicBuilder } from '../lib/now-feed';
import en from '../messages/en.json';
import zh from '../messages/zh-CN.json';

async function source(path: string): Promise<string> {
  return readFile(new URL(path, import.meta.url), 'utf8');
}

describe('cloud social presence positioning', () => {
  test('puts local preview and publishing ahead of discovery in both languages', async () => {
    const [page, hero, discovery] = await Promise.all([
      source('../app/page.tsx'),
      source('../app/components/card-stage.tsx'),
      source('../app/leaderboard/page.tsx'),
    ]);
    for (const copy of [en.studio, zh.studio]) {
      for (const label of [
        copy.headline,
        copy.highlight,
        copy.description,
        copy.local,
        copy.publish,
        copy.share,
        copy.create,
        copy.copyGithub,
      ]) {
        expect(label.trim()).not.toBe('');
      }
    }
    expect(page).toContain('<HomeIntro');
    expect(page).not.toContain('loadLiveBuilderRows');
    expect(page).toContain('MAGPIE_INSTALL');
    expect(hero).toContain("t('create')");
    expect(hero).toContain("'/onboarding'");
    expect(hero).toContain('style');
    expect(discovery).toContain('loadLiveBuilderRows');
  });

  test('standalone now pages redirect back to the homepage', async () => {
    const page = await source('../app/now/page.tsx');
    const localizedPage = await source('../app/[locale]/now/page.tsx');

    expect(page).toContain("redirect('/')");
    expect(page).not.toContain('loadLiveBuilderRows');
    expect(page).not.toContain("getTranslations('now')");
    expect(localizedPage).toContain("redirect({ href: '/', locale })");
    expect(localizedPage).not.toContain('NowPage');
  });

  test('navigation exposes theme and language controls without the now page link', async () => {
    const nav = await source('../app/components/cloud-nav.tsx');
    const languageToggle = await source('../app/components/language-toggle.tsx');

    expect(nav).toContain('LanguageToggle');
    expect(nav).toContain('ThemeToggle');
    expect(nav).not.toContain('href="/now"');
    expect(nav).not.toContain("active?: 'account' | 'arena' | 'home' | 'now';");
    expect(languageToggle).toContain("'use client'");
  });

  test('localized device login text comes from message files', async () => {
    const page = await source('../app/login/device/page.tsx');

    expect(page).toContain("getTranslations('deviceLogin')");
    expect(page).toContain("t('joinLeaderboard')");
    expect(page).not.toContain('Join NowCoding Arena');
    expect(page).not.toContain('Arena can publish');
  });

  test('root metadata and html lang follow the active locale', async () => {
    const layout = await source('../app/layout.tsx');

    expect(layout).toContain('generateMetadata');
    expect(layout).toContain('getRootLocale');
    expect(layout).toContain('REQUEST_LOCALE_HEADER');
    expect(layout).toContain("namespace: 'metadata'");
    expect(layout).toContain('lang={locale}');
  });

  test('profile puts share actions before activity proof', async () => {
    const page = await source('../app/u/[username]/page.tsx');

    const actions = await source('../app/components/share-actions.tsx');
    expect(actions).toContain("t('copyGithub')");
    expect(actions).toContain('readmeCardMarkdown(card)');
    expect(actions).toContain('X / Twitter');
    expect(actions).toContain('LinkedIn');
    const shareIndex = page.indexOf('<ShareActions');
    const proofIndex = page.indexOf('<ActivityHistory');
    expect(shareIndex).toBeGreaterThanOrEqual(0);
    expect(proofIndex).toBeGreaterThan(shareIndex);
  });

  test('arena is framed as opt-in discovery with required filters', async () => {
    const page = await source('../app/leaderboard/page.tsx');

    expect(page).toContain("getTranslations('leaderboard')");
    expect(page).toContain("t('headline')");
    expect(page).toContain("t('optInDiscovery')");
    expect(page).toContain("t('joinArena')");
    for (const metric of ['tokens', 'active_time', 'streak', 'time_saved']) {
      expect(page).toContain(metric);
    }
  });

  test('usage page is signed-in and secondary', async () => {
    const page = await source('../app/usage/page.tsx');

    expect(page).toContain("t('signInRequired')");
    expect(page).toContain("note={t('title')}");
    expect(page).toContain("getTranslations('usage')");
    expect(page).toContain("t('description')");
    expect(page).toContain("t('viewPublicPresence')");
  });

  test('public discovery only returns allowlisted fields even if a query gains private columns', () => {
    const row = {
      username: 'reader',
      display_name: null,
      now_text: 'Working on docs',
      at: '2026-05-23T17:28:30Z',
      source: 'codex',
      project: '/local/path',
      hostname: 'secret',
      tokenHash: 'secret',
    };
    expect(publicBuilder(row, new Date('2026-05-23T17:29:00Z'))).toEqual({
      username: 'reader',
      name: 'reader',
      note: 'Working on docs',
      source: 'codex',
      live: true,
    });
  });
});
