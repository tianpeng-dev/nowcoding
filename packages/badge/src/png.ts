import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderAsync } from '@resvg/resvg-js';
import { CARD_CACHE_CONTROL, CARD_HEIGHT, CARD_WIDTH, SOCIAL_HEIGHT, SOCIAL_WIDTH } from './index';

// All cards share the same artboard. Extend its background to social aspect ratio without
// stretching text or cropping the footer. Fonts are staged at build time, including on Vercel.
export async function cardPng(svg: string) {
  const height = (CARD_WIDTH * SOCIAL_HEIGHT) / SOCIAL_WIDTH;
  const offset = (height - CARD_HEIGHT) / 2;
  const background = svg.match(/<rect\b[^>]*?\bfill="(#[a-f\d]{3,6})"/i)?.[1] ?? '#fafaf7';
  const body = svg.replace(/^\s*<svg\b[^>]*>/, '');
  const social = `<svg xmlns="http://www.w3.org/2000/svg" width="${SOCIAL_WIDTH}" height="${SOCIAL_HEIGHT}" viewBox="0 -${offset} ${CARD_WIDTH} ${height}">${body}`;
  const directory = join(process.cwd(), '.card-fonts');
  if (
    !existsSync(join(directory, 'Geist_400Regular.ttf')) ||
    !existsSync(join(directory, 'NotoSansSC_400Regular.ttf'))
  )
    throw new Error('Card fonts are missing from the server build');
  const artboard = svg.includes('viewBox="0 0 800 420"') ? svg : social;
  const resolved = artboard
    .replaceAll('font-family="serif"', 'font-family="Newsreader, serif"')
    .replaceAll('font-family="monospace"', 'font-family="Geist Mono, monospace"');
  const image = await renderAsync(resolved, {
    background,
    font: {
      loadSystemFonts: false,
      fontDirs: [directory],
      defaultFontFamily: 'Geist',
      sansSerifFamily: 'Geist',
      monospaceFamily: 'Geist Mono',
      serifFamily: 'Newsreader',
    },
  });
  return image.asPng();
}

export async function cardPngResponse(svg: string) {
  const bytes = await cardPng(svg);
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Cache-Control': CARD_CACHE_CONTROL,
      'Content-Type': 'image/png',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
