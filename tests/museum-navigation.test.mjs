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
