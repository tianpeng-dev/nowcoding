import { svgResponse } from '@nowcoding/badge';
import { cardStyles } from '@nowcoding/badge/card';
import { renderTemplatePreview } from '../../../../lib/card-preview';

export function generateStaticParams() {
  return cardStyles.map(({ id }) => ({ id }));
}

export const dynamic = 'force-static';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const svg = renderTemplatePreview((await params).id);
  return svg ? svgResponse(svg) : new Response('Not found', { status: 404 });
}
