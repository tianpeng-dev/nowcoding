export { formatCompactTokenTotal } from '@nowcoding/badge';
export function clampLabel(value: string | null | undefined, maxLength: number): string {
  if (maxLength <= 0) {
    return '';
  }

  const normalized = value?.trim() || 'none';
  if (normalized.length <= maxLength) {
    return normalized;
  }

  if (maxLength <= 3) {
    return normalized.slice(0, maxLength);
  }

  return `${normalized.slice(0, maxLength - 3)}...`;
}
