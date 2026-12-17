import { renderProfileCard } from '@/lib/render-profile-card';
import { svgResponse } from '@nowcoding/badge';
import type { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  return svgResponse(await renderProfileCard(req));
}
