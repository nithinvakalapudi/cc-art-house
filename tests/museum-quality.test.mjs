import test from 'node:test';
import assert from 'node:assert/strict';
import { museumDpr } from '../src/components/immersive-gallery/museum-quality.ts';

test('4K uses native density within the viewport and GPU limits', () => {
  assert.equal(museumDpr(1920, 1080, 2, '4K', 8192, false), 2);
  assert.equal(museumDpr(1920, 1080, 2, '4K', 2048, false), 2048 / 1920);
  assert.equal(museumDpr(3840, 2160, 2, '4K', 8192, false), 1);
});
test('Auto preserves a mobile budget while Low, Medium and High cap desktop buffers', () => {
  assert.equal(museumDpr(390, 650, 3, 'Auto', 8192, true), 1);
  assert.equal(museumDpr(1920, 1080, 2, 'Low', 8192, false), 2 / 3);
  assert.equal(museumDpr(1920, 1080, 2, 'Medium', 8192, false), 1);
  assert.equal(museumDpr(1920, 1080, 2, 'High', 8192, false), 4 / 3);
});
