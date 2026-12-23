import test from 'node:test';
import assert from 'node:assert/strict';
import { readBoundedBody, readBoundedJson } from '../src/lib/request-body.ts';
import { hasSupportedImageSignature } from '../src/lib/image-signature.ts';

test('bounded request accepts valid JSON and rejects malformed or oversized JSON', async () => {
  assert.deepEqual(await readBoundedJson(new Request('http://localhost', { method: 'POST', body: '{"ok":true}' }), 20), { ok: true });
  await assert.rejects(readBoundedJson(new Request('http://localhost', { method: 'POST', body: '{' }), 20), SyntaxError);
  await assert.rejects(readBoundedJson(new Request('http://localhost', { method: 'POST', body: 'x'.repeat(21) }), 20), RangeError);
});

test('body length guard rejects oversized stream and declared length', async () => {
  assert.equal(await readBoundedBody(new Request('http://localhost', { method: 'POST', body: 'a', headers: { 'content-length': '100' } }), 10), null);
  const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(11)); controller.close(); } });
  assert.equal(await readBoundedBody(new Request('http://localhost', { method: 'POST', body, duplex: 'half' }), 10), null);
});

test('image signatures reject spoofed MIME, truncated files and unsupported types', async () => {
  assert.equal(await hasSupportedImageSignature(new Blob(['<html>'], { type: 'image/jpeg' })), false);
  assert.equal(await hasSupportedImageSignature(new Blob([new Uint8Array([255,216])], { type: 'image/jpeg' })), false);
  assert.equal(await hasSupportedImageSignature(new Blob(['<svg/>'], { type: 'image/svg+xml' })), false);
  assert.equal(await hasSupportedImageSignature(new Blob([new Uint8Array([137,80,78,71,13,10,26,10])], { type: 'image/png' })), true);
  assert.equal(await hasSupportedImageSignature(new Blob([new Uint8Array([255,216,255])], { type: 'image/jpeg' })), true);
  assert.equal(await hasSupportedImageSignature(new Blob(['RIFF0000WEBP'], { type: 'image/webp' })), true);
});
