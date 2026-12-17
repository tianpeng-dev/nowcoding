import { copyFile } from 'node:fs/promises';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node20',
  outDir: 'dist',
  clean: true,
  async onSuccess() {
    await copyFile('../../packages/badge/src/surface.css', 'dist/surface.css');
    for (const name of [
      'Geist-Regular.ttf',
      'Geist-SemiBold.ttf',
      'GeistMono-Regular.ttf',
      'OFL-Geist.txt',
      'OFL-GeistMono.txt',
    ]) {
      await copyFile(`../cloud/public/fonts/open/${name}`, `dist/${name}`);
    }
  },
  noExternal: [/.*/],
  banner: {
    js: "import { createRequire as createNodeRequire } from 'node:module'; const require = createNodeRequire(import.meta.url);",
  },
  splitting: false,
  shims: false,
  dts: false,
});
