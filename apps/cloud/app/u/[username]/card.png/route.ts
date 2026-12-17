import { cardPngResponse } from '@nowcoding/badge/png';
import { renderProfileCard } from '../../../../lib/profile-card';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const svg = await renderProfileCard(
    username,
    new URL(request.url).searchParams.get('style'),
    true,
  );
  return svg ? cardPngResponse(svg) : new Response('Not found', { status: 404 });
}
