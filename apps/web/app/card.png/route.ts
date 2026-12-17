import { renderProfileCard } from '@/lib/render-profile-card';
import { cardPngResponse } from '@nowcoding/badge/png';
import type { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  return cardPngResponse(await renderProfileCard(req, true));
}
