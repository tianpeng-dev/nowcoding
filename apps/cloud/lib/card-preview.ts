import { cardStyles, renderShareCard } from '@nowcoding/badge/card';
import { exampleCard } from '@nowcoding/badge/example';

export function renderTemplatePreview(id: string) {
  if (!cardStyles.some((style) => style.id === id)) return null;
  return renderShareCard(exampleCard, id);
}
