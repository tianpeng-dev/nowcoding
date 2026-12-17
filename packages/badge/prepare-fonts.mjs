// Copy only the faces we use. The full font families are much larger than a function bundle.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

const resolve = createRequire(import.meta.url).resolve;
const directory = join(process.cwd(), '.card-fonts');
mkdirSync(directory, { recursive: true });
for (const face of [
  'geist/400Regular/Geist_400Regular.ttf',
  'geist/700Bold/Geist_700Bold.ttf',
  'geist-mono/400Regular/GeistMono_400Regular.ttf',
  'newsreader/400Regular/Newsreader_400Regular.ttf',
  'noto-sans-sc/400Regular/NotoSansSC_400Regular.ttf',
]) {
  copyFileSync(resolve(`@expo-google-fonts/${face}`), join(directory, basename(face)));
}
