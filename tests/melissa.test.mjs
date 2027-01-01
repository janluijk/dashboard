import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alOpServer, groepeer, metWachtrij, vandaag, vinkInWachtrij } from '../src/lib/melissa/wachtrij.ts';

const item = (o) => ({ id: 'a', tekst: 'x', af: false, afOp: null, dag: null, volgorde: 1, tijd: null, kop: null, gewijzigd: '2027-01-01T08:00:00.000Z', ...o });
const DAG = '2027-01-01';

test('today is the date in Amsterdam', () => {
  assert.equal(vandaag(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
});

test('queued items and tick-offs show on top of the server list', () => {
  const items = [item({ id: 'a', tekst: 'Kapper', dag: DAG })];
  const q = [
    { soort: 'nieuw', lokaalId: 'lokaal-1', tekst: 'Melk', dag: 'vandaag', op: '2027-01-01T09:00:00.000Z' },
    { soort: 'af', itemId: 'a', af: true, op: '2027-01-01T09:01:00.000Z' },
  ];
  const uit = metWachtrij(items, q, DAG);
  assert.equal(uit.find((i) => i.id === 'a').af, true);
  const melk = uit.find((i) => i.id === 'lokaal-1');
  assert.equal(melk.dag, DAG);
  assert.equal(melk.volgorde, 2);
});

test('ticking off an unsent item drops it; a second tick replaces the first', () => {
  const q = [{ soort: 'nieuw', lokaalId: 'lokaal-1', tekst: 'Melk', dag: 'vandaag', op: 't' }];
  assert.deepEqual(vinkInWachtrij(q, 'lokaal-1', true, 't2'), []);
  const q2 = vinkInWachtrij(vinkInWachtrij([], 'a', true, 't1'), 'a', false, 't2');
  assert.deepEqual(q2, [{ soort: 'af', itemId: 'a', af: false, op: 't2' }]);
});

test('groups: today, left over, done today, counts', () => {
  const g = groepeer(
    [
      item({ id: '1', dag: DAG, volgorde: 2 }),
      item({ id: '2', dag: DAG, volgorde: 1, tijd: '09:00' }),
      item({ id: '3', dag: '2026-12-30' }),
      item({ id: '4', dag: '2027-01-05' }),
      item({ id: '5' }),
      item({ id: '6', af: true, afOp: '2027-01-01T10:00:00.000Z', dag: null }),
      item({ id: '7', af: true, afOp: '2026-12-20T10:00:00.000Z', dag: '2026-12-20' }),
    ],
    DAG,
  );
  assert.deepEqual(g.vandaag.map((i) => i.id), ['2', '1']);
  assert.deepEqual(g.blijvenLiggen.map((i) => i.id), ['3']);
  assert.deepEqual(g.afVandaag.map((i) => i.id), ['6']);
  assert.equal(g.later, 1);
  assert.equal(g.gepland, 1);
});

test('a retried item that already reached the server is recognised', () => {
  const w = { soort: 'nieuw', lokaalId: 'lokaal-1', tekst: 'Melk ', dag: 'vandaag', op: '2027-01-01T09:00:00.000Z' };
  assert.equal(alOpServer(w, [item({ tekst: 'melk', gewijzigd: '2027-01-01T09:00:01.000Z' })]), true);
  assert.equal(alOpServer(w, [item({ tekst: 'melk', gewijzigd: '2027-01-01T08:00:00.000Z' })]), false);
});
