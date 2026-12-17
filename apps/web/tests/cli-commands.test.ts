import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CANONICAL_GITHUB_REPO,
  CLOUD_GLOBAL_COMMANDS,
  CLOUD_NPX_COMMANDS,
  COMMAND_BLOCK_LABELS,
  NPM_PACKAGE_NAME,
  SOURCE_VERIFY_COMMANDS,
  selfHostedBroadcastCommands,
} from '../lib/cli-commands';

const repoRoot = process.cwd();
const canonicalRepo = 'https://github.com/tianpeng-dev/nowcoding';
const canonicalCloneCommand = `git clone ${canonicalRepo}.git`;
const englishSocialFirstSentence =
  'NowCoding shows what builders are coding with AI right now, then turns that live activity into profiles, README cards, badges, and social proof.';
const globalDaemonCommandBlock = CLOUD_GLOBAL_COMMANDS.join('\n');
const sourceVerifyBlock = SOURCE_VERIFY_COMMANDS.join('\n');

function readJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(join(repoRoot, path), 'utf8')) as T;
}

function readTextFile(path: string): string {
  return readFileSync(join(repoRoot, path), 'utf8');
}

type PackageMetadata = {
  homepage: string;
  repository: {
    type: string;
    url: string;
    directory?: string;
  };
  bugs: {
    url: string;
  };
};

describe('CLI command contract', () => {
  it('uses the official GitHub repository and npm package', () => {
    expect(CANONICAL_GITHUB_REPO).toBe(canonicalRepo);
    expect(NPM_PACKAGE_NAME).toBe('nowcoding');
  });

  it('frames CLI setup as social presence broadcasting', () => {
    expect(COMMAND_BLOCK_LABELS).toEqual({
      primary: 'Start broadcasting your AI coding presence',
      oneShot: 'Share your current activity once',
      source: 'Verify from GitHub source',
    });
  });

  it('keeps daemon setup on the global binary path', () => {
    expect(CLOUD_GLOBAL_COMMANDS).toEqual([
      'npm install -g nowcoding',
      'nowcoding login',
      'nowcoding daemon install',
      'nowcoding daemon start',
      'nowcoding status',
    ]);
    expect(CLOUD_GLOBAL_COMMANDS.join('\n')).not.toContain('npx nowcoding daemon');
  });

  it('keeps one-shot npx sync separate from daemon setup', () => {
    expect(CLOUD_NPX_COMMANDS).toEqual(['npx nowcoding login', 'npx nowcoding sync']);
  });

  it('builds self-hosted broadcast commands for the current deployment', () => {
    expect(selfHostedBroadcastCommands('https://peng.vercel.app')).toEqual([
      'npm install -g nowcoding',
      'nowcoding init --endpoint https://peng.vercel.app',
      'nowcoding sync',
      'nowcoding daemon install',
      'nowcoding daemon start',
      'nowcoding status',
    ]);
  });

  it('documents source verification from GitHub', () => {
    expect(SOURCE_VERIFY_COMMANDS).toEqual([
      canonicalCloneCommand,
      'cd nowcoding',
      'corepack enable',
      'pnpm install',
      'pnpm --filter nowcoding build',
      'node apps/cli/bin/nowcoding.js --help',
    ]);
  });

  it('keeps package metadata on the current public GitHub repository', () => {
    const rootPackage = readJsonFile<PackageMetadata>('package.json');
    const cliPackage = readJsonFile<PackageMetadata>('apps/cli/package.json');

    expect(rootPackage.homepage).toBe(`${canonicalRepo}#readme`);
    expect(rootPackage.repository).toEqual({
      type: 'git',
      url: `git+${canonicalRepo}.git`,
    });
    expect(rootPackage.bugs.url).toBe(`${canonicalRepo}/issues`);

    expect(cliPackage.homepage).toBe(`${canonicalRepo}#readme`);
    expect(cliPackage.repository).toEqual({
      type: 'git',
      url: `git+${canonicalRepo}.git`,
      directory: 'apps/cli',
    });
    expect(cliPackage.bugs.url).toBe(`${canonicalRepo}/issues`);
  });

  it('keeps README daemon setup on global commands and source verification on the public repo', () => {
    for (const readmePath of ['apps/cli/README.md']) {
      const readme = readTextFile(readmePath);

      expect(readme).toContain(globalDaemonCommandBlock);
      expect(readme).toContain(sourceVerifyBlock);
      expect(readme).not.toContain('npx nowcoding daemon');
    }
  });

  it('keeps CLI product guidance and the actual source checks in the CLI reference', () => {
    expect(readTextFile('apps/cli/README.md')).toContain(englishSocialFirstSentence);
  });

  it.each(['README.md', 'README_zh.md'])(
    'offers a stable sample, Magpie first, Cloud CLI fallback and a contribution path in %s',
    (file) => {
      const page = readTextFile(file);
      const install = page.indexOf('https://usemagpie.ai/p/magpie-nowcoding');
      expect(install).toBeGreaterThan(0);
      expect(install).toBeLessThan(page.indexOf('npm install -g nowcoding'));
      expect(page).toContain('magpie plugin add npm:magpie-nowcoding');
      expect(page).toContain('nowcoding login\nnowcoding sync');
      expect(page).toContain(`](docs/assets/nowcoding.svg)](${canonicalRepo})`);
      expect(page).toContain('https://nowcoding.cc/u/tianpeng-dev/card.svg');
      expect(page).toContain('docs/card-templates.md');
      expect(page).not.toContain('npx nowcoding daemon');
      expect(readTextFile('docs/assets/nowcoding.svg')).toContain('<svg');
    },
  );
});
