import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { museumLayout, museumWaypoints, canWalk, segmentIsWalkable } from '../src/components/immersive-gallery/museum-layout.ts';

test('the museum creates distinct rooms and routes through their offset doors', () => {
  const layout = museumLayout([
    { exhibition: 'Heritage Hall' },
    { exhibition: 'Art Studio' },
    { exhibition: 'Memory Room' },
  ]);
  assert.equal(layout.rooms.length, 5);
  assert.equal(new Set(layout.stops.map(stop => stop.z)).size, 3);
  const points = museumWaypoints(layout, [0, 7.4], [2, layout.stops[2].z]);
  for (let i = 1; i < points.length; i++) {
    const [x,z] = points[i-1];
    const [xx,zz] = points[i];
    for (let t=0; t<=1; t+=.01) assert(canWalk(layout,x+(xx-x)*t,z+(zz-z)*t));
  }
  assert(!canWalk(layout, 4.7, 4));
});

test('free exploration keeps visitors out of lobby seating and exterior walls', () => {
  const layout = museumLayout([]);
  assert.equal(layout.rooms.length, 2);
  assert.equal(canWalk(layout, -4.4, 6.35), false);
  assert.equal(canWalk(layout, 0, 6.35), true);
  assert.equal(canWalk(layout, 5.1, 6.35), false);
});
test('Blender routes connect all four rooms through exported doorways', () => {
  const data = JSON.parse(readFileSync(new URL('../src/components/immersive-gallery/blender-layout.json', import.meta.url), 'utf8'));
  const layout = museumLayout([{ exhibition: 'Memory Room' }], data);
  assert.equal(layout.slots.length, 15);
  const from = [data.spawn[0], data.spawn[2]];
  const to = [0, -26];
  const route = museumWaypoints(layout, from, to);
  assert.deepEqual(route.at(-1), to);
  for (let i = 1; i < route.length; i++) {
    assert(segmentIsWalkable(data, route[i - 1], route[i]));
  }
  assert.equal(canWalk(layout, 2, -13.22), false);
  assert.equal(canWalk(layout, -2.94, -9.22), false);
});

test('arrival route crosses the facade and connects the garden to Memory Room', () => {
  const readLayout = name => JSON.parse(readFileSync(new URL('../src/components/immersive-gallery/' + name, import.meta.url), 'utf8'));
  const interior = readLayout('blender-layout.json');
  const exterior = readLayout('museum-exterior-layout.json');
  const data = {
    ...interior,
    spawn: exterior.spawn,
    rooms: [exterior.garden, ...interior.rooms],
    doorways: [exterior.threshold, ...interior.doorways],
    obstacles: [...exterior.obstacles, ...interior.obstacles],
  };
  const layout = museumLayout([], data);
  const target = [0, -26];
  const route = museumWaypoints(layout, [0, exterior.spawn[2]], target);
  assert.deepEqual(route.at(-1), target);
  route.slice(1).forEach((point, i) => assert(segmentIsWalkable(data, route[i], point)));
  assert(segmentIsWalkable(data, [0, exterior.spawn[2]], [0, exterior.threshold.z - 3]));
  assert(canWalk(layout, 0, exterior.threshold.z));
  assert(!canWalk(layout, 2, exterior.threshold.z));
  assert(!canWalk(layout, 2.35, 12.3));
  assert.equal(layout.slots.length, 15);
});

