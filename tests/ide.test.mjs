import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ideUrlFromEnv, parseIdeUrl } from '../src/lib/ide.ts';

test('accepts a Tailscale Serve address and keeps only the origin', () => {
  assert.equal(parseIdeUrl('https://pc.tail1234.ts.net/'), 'https://pc.tail1234.ts.net');
  assert.equal(parseIdeUrl(' https://pc.tail1234.ts.net/iets?x=1 '), 'https://pc.tail1234.ts.net');
});

test('refuses anything that is not https on ts.net', () => {
  assert.equal(parseIdeUrl(undefined), null);
  assert.equal(parseIdeUrl(''), null);
  assert.equal(parseIdeUrl('http://pc.tail1234.ts.net'), null);
  assert.equal(parseIdeUrl('https://example.com'), null);
  assert.equal(parseIdeUrl('https://ts.net.example.com'), null);
  assert.equal(parseIdeUrl('https://user:pw@pc.tail1234.ts.net'), null);
  assert.equal(parseIdeUrl('javascript:alert(1)'), null);
});

test('IDE_URL wins over NEXT_PUBLIC_IDE_URL', () => {
  assert.equal(ideUrlFromEnv({ IDE_URL: 'https://a.t.ts.net', NEXT_PUBLIC_IDE_URL: 'https://b.t.ts.net' }), 'https://a.t.ts.net');
  assert.equal(ideUrlFromEnv({ NEXT_PUBLIC_IDE_URL: 'https://b.t.ts.net' }), 'https://b.t.ts.net');
});
