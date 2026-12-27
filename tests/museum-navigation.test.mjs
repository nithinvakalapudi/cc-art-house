import test from 'node:test';
import assert from 'node:assert/strict';
import { museumLayout, museumWaypoints, canWalk } from '../src/components/immersive-gallery/museum-layout.ts';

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
