export const museumQualities = ['Auto', 'Low', 'Medium', 'High', '4K'] as const;
export type MuseumQuality = typeof museumQualities[number];

export function museumDpr(width: number, height: number, native: number, quality: MuseumQuality, limit: number, economical: boolean) {
  if (width <= 0 || height <= 0) return 1;
  const profile = economical ? 'Low' : quality === 'Auto' ? 'High' : quality;
  const caps = { Low: [1280, 720], Medium: [1920, 1080], High: [2560, 1440], '4K': [3840, 2160] };
  const [maxWidth, maxHeight] = caps[profile];
  return Math.min(native, maxWidth / width, maxHeight / height, limit / width, limit / height, economical ? 1 : Infinity);
}
