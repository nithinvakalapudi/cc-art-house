import type { GalleryArtwork } from './immersive-gallery';

export const EYE_HEIGHT = 1.69;
export const ROOM_WIDTH = 10.8;
export const LOBBY_SEATING = { side: -1, z: 6.35 } as const;

export function museumLayout(artworks: GalleryArtwork[]) {
  let front = 4;
  const rooms = [{ name: 'Entrance lobby', front: 8, back: front, opening: 0 }];
  const stops: { x: number; z: number; side: -1 | 1; art: GalleryArtwork; index: number }[] = [];
  const groups = new Map<string, GalleryArtwork[]>();
  for (const art of artworks) {
    const room = art.exhibition || 'Art Studio';
    const group = groups.get(room) ?? [];
    group.push(art);
    groups.set(room, group);
  }
  for (const [name, items] of groups) {
    for (let offset = 0; offset < items.length; offset += 6) {
      const batch = items.slice(offset, offset + 6);
      const depth = Math.max(5.6, Math.ceil(batch.length / 2) * 3 + 1.6);
      rooms.push({ name, front, back: front - depth, opening: rooms.length % 2 ? 1.15 : -1.15 });
      batch.forEach((art, i) => {
        const side = i % 2 ? 1 : -1;
        stops.push({ art, side, x: side * 5.3, z: front - 2.3 - Math.floor(i / 2) * 3, index: artworks.indexOf(art) });
      });
      front -= depth;
    }
  }
  rooms.push({ name: 'Exhibition exit', front, back: front - 3.2, opening: 0 });
  return { rooms, stops };
}
export type MuseumLayout = ReturnType<typeof museumLayout>;

export function canWalk(layout: MuseumLayout, x: number, z: number) {
  if (Math.abs(x) > 4.97 || z > 7.65 || z < layout.rooms.at(-1)!.back + .35) return false;
  if (x < -3.65 && Math.abs(z - LOBBY_SEATING.z) < 1.85) return false;
  return layout.rooms.slice(1).every(room => Math.abs(z - room.front) > .43 || Math.abs(x - room.opening) < 1.2);
}

export function museumWaypoints(layout: MuseumLayout, from: [number, number], to: [number, number]): [number, number][] {
  const forward = to[1] < from[1];
  const thresholds = layout.rooms.slice(1).filter(room => room.front < Math.max(from[1], to[1]) && room.front > Math.min(from[1], to[1]));
  if (!forward) thresholds.reverse();
  const direction = forward ? -1 : 1;
  return [from, ...thresholds.flatMap(({ opening, front }): [number, number][] => [
    [opening, front - direction * .65], [opening, front + direction * .65],
  ]), to];
}

