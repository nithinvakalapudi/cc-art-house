import type { GalleryArtwork } from './immersive-gallery';

export type ExportedLayout = {
  coordinateSystem: string;
  eyeHeight: number;
  spawn: number[];
  rooms: { name: string; x: number[]; z: number[] }[];
  doorways: { x: number; z: number; width: number; depth: number }[];
  obstacles: { name: string; center: number[]; size: number[] }[];
  artworkSlots: { name: string; center: number[]; normal: number[]; size: number[] }[];
};
export const visitorRadius = .28;

export function bindMuseumSlots(artworks: GalleryArtwork[], data: ExportedLayout) {
  const remaining = new Set(artworks.keys());
  const result = data.artworkSlots.map(slot => ({ ...slot, index: -1 }));
  for (const slot of result) {
    const room = data.rooms.find(room => slot.center[2] >= room.z[0] && slot.center[2] <= room.z[1]);
    const index = [...remaining].find(index => artworks[index].exhibition === room?.name);
    if (index !== undefined) {
      slot.index = index;
      remaining.delete(index);
    }
  }
  for (const index of remaining) {
    const slot = result.find(slot => slot.index === -1);
    if (slot) slot.index = index;
  }
  return result;
}

export function canWalkExport(data: ExportedLayout, x: number, z: number) {
  const first = data.rooms[0], last = data.rooms.at(-1)!;
  return data.rooms.some(room => z >= room.z[0] - visitorRadius && z <= room.z[1] + visitorRadius &&
    x >= room.x[0] + visitorRadius && x <= room.x[1] - visitorRadius) &&
    z >= last.z[0] + visitorRadius && z <= first.z[1] - visitorRadius &&
    data.doorways.every(door => Math.abs(z - door.z) > door.depth / 2 + visitorRadius ||
      Math.abs(x - door.x) <= door.width / 2 - visitorRadius) &&
    data.obstacles.every(({ center, size }) => Math.abs(x - center[0]) >= size[0] / 2 + visitorRadius ||
      Math.abs(z - center[2]) >= size[2] / 2 + visitorRadius);
}

export function segmentIsWalkable(data: ExportedLayout, from: [number, number], to: [number, number]) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / .08));
  return Array.from({ length: steps + 1 }, (_, i) => i / steps).every(t =>
    canWalkExport(data, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t));
}

export const EYE_HEIGHT = 1.69;
export const ROOM_WIDTH = 10.8;
export const LOBBY_SEATING = { side: -1, z: 6.35 } as const;

type Stop = { normal?: number[]; x: number; z: number; side: -1 | 1; art: GalleryArtwork; index: number; y?: number; width?: number; height?: number };

export function museumLayout(artworks: GalleryArtwork[], exportedMuseum?: ExportedLayout) {
  if (exportedMuseum) {
    const slots = bindMuseumSlots(artworks, exportedMuseum);
    const stops: Stop[] = slots.filter(slot => slot.index >= 0).map(slot => ({
      normal: slot.normal, x: slot.center[0], y: slot.center[1], z: slot.center[2], width: slot.size[0], height: slot.size[1],
      side: slot.normal[0] > 0 ? -1 : 1, art: artworks[slot.index], index: slot.index,
    }));
    return { stops, slots, data: exportedMuseum, rooms: exportedMuseum.rooms.map(room => ({
      name: room.name, front: room.z[1], back: room.z[0], opening: 0,
    })) };
  }
  let front = 4;
  const rooms = [{ name: 'Entrance lobby', front: 8, back: front, opening: 0 }];
  const stops: Stop[] = [];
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
  return { rooms, stops, data: undefined, slots: undefined };
}
export type MuseumLayout = ReturnType<typeof museumLayout>;

export function canWalk(layout: MuseumLayout, x: number, z: number) {
  if (layout.data) return canWalkExport(layout.data, x, z);
  if (Math.abs(x) > 4.97 || z > 7.65 || z < layout.rooms.at(-1)!.back + .35) return false;
  if (x < -3.65 && Math.abs(z - LOBBY_SEATING.z) < 1.85) return false;
  return layout.rooms.slice(1).every(room => Math.abs(z - room.front) > .43 || Math.abs(x - room.opening) < 1.2);
}

export function museumWaypoints(layout: MuseumLayout, from: [number, number], to: [number, number]): [number, number][] {
  if (layout.data) {
    const data = layout.data;
    if (segmentIsWalkable(data, from, to)) return [from, to];
    const candidates: [number, number][] = [from, to, [0, from[1]], [0, to[1]]];
    for (const { center, size } of data.obstacles) {
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        candidates.push([center[0] + side * (size[0] / 2 + .36), center[2] + end * (size[2] / 2 + .36)]);
      }
    }
    for (const door of data.doorways) candidates.push([door.x, door.z]);
    const distance = candidates.map((_, i) => i === 0 ? 0 : Infinity);
    const previous = candidates.map(() => -1);
    const pending = new Set(candidates.keys());
    while (pending.size) {
      const next = [...pending].reduce((a, b) => distance[a] <= distance[b] ? a : b);
      if (!Number.isFinite(distance[next]) || next === 1) break;
      pending.delete(next);
      for (const index of pending) {
        const a = candidates[next], b = candidates[index];
        const cost = distance[next] + Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (cost < distance[index] && segmentIsWalkable(data, a, b)) {
          distance[index] = cost;
          previous[index] = next;
        }
      }
    }
    if (previous[1] < 0) return [from];
    const route = [to];
    for (let i = previous[1]; i >= 0; i = previous[i]) route.unshift(candidates[i]);
    return route;
  }
  const forward = to[1] < from[1];
  const thresholds = layout.rooms.slice(1).filter(room => room.front < Math.max(from[1], to[1]) && room.front > Math.min(from[1], to[1]));
  if (!forward) thresholds.reverse();
  const direction = forward ? -1 : 1;
  return [from, ...thresholds.flatMap(({ opening, front }): [number, number][] => [
    [opening, front - direction * .65], [opening, front + direction * .65],
  ]), to];
}

