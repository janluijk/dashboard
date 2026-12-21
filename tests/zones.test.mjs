import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneRewrites, zoneUrl } from '../src/lib/zones.ts';

const TODO = { path: '/todo', envVar: 'TODO_ZONE_URL' };

test('no env var means no rewrite', () => {
  assert.deepEqual(zoneRewrites([TODO], {}), []);
  assert.deepEqual(zoneRewrites([TODO], { TODO_ZONE_URL: '  ' }), []);
  assert.deepEqual(zoneRewrites([TODO], { TODO_ZONE_URL: 'not a url' }), []);
  assert.deepEqual(zoneRewrites([TODO], { TODO_ZONE_URL: 'javascript:alert(1)' }), []);
});

test('rewrites the path and everything under it to the zone', () => {
  assert.deepEqual(zoneRewrites([TODO], { TODO_ZONE_URL: 'https://todo-x.vercel.app/' }), [
    { source: '/todo', destination: 'https://todo-x.vercel.app/todo' },
    { source: '/todo/:path*', destination: 'https://todo-x.vercel.app/todo/:path*' },
  ]);
});

test('keeps only the origin of the zone url', () => {
  assert.equal(zoneUrl(TODO, { TODO_ZONE_URL: 'https://todo-x.vercel.app/todo' }), 'https://todo-x.vercel.app');
});

test('more zones each get their own rewrites', () => {
  const zones = [TODO, { path: '/recepten', envVar: 'RECEPTEN_ZONE_URL' }];
  const rewrites = zoneRewrites(zones, { RECEPTEN_ZONE_URL: 'https://r.vercel.app' });
  assert.deepEqual(rewrites.map((r) => r.source), ['/recepten', '/recepten/:path*']);
});
