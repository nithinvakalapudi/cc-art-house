const dimension = '[0-9]+(?:[.][0-9]+)?';
export const giftSizePattern = `[ ]*${dimension}[ ]*[xX×*][ ]*${dimension}[ ]*`;
const sizeExpression = new RegExp(`^\\s*(${dimension})\\s*[xX×*]\\s*(${dimension})\\s*$`);

export function formatGiftSize(value: string): string | null {
  const match = sizeExpression.exec(value);
  if (!match) return null;

  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;

  return `${match[1]} x ${match[2]}`;
}
