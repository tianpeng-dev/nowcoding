import { svgResponse } from '@nowcoding/badge';
import { renderProfileCard } from '../../../../lib/profile-card';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const svg = await renderProfileCard(username, new URL(request.url).searchParams.get('style'));
  return svg ? svgResponse(svg) : new Response('Not found', { status: 404 });
}
