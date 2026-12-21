import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedAthlete, parseAllowedAthleteIds } from '../src/lib/auth/allowlist.ts';

test('only listed athletes are allowed', () => {
  assert.equal(isAllowedAthlete(123, '123,456'), true);
  assert.equal(isAllowedAthlete(456, ' 123 , 456 '), true);
  assert.equal(isAllowedAthlete(789, '123,456'), false);
});

test('fails closed when the list is missing, empty or garbage', () => {
  assert.equal(isAllowedAthlete(123, undefined), false);
  assert.equal(isAllowedAthlete(123, ''), false);
  assert.equal(isAllowedAthlete(123, ' , ,abc'), false);
  assert.equal(isAllowedAthlete(0, '0'), false);
});

test('rejects non-numeric athlete ids', () => {
  assert.equal(isAllowedAthlete('123', '123'), false);
  assert.equal(isAllowedAthlete(undefined, '123'), false);
  assert.equal(isAllowedAthlete(null, '123'), false);
  assert.equal(isAllowedAthlete(12.5, '12'), false);
});

test('parses only plain positive integers', () => {
  assert.deepEqual([...parseAllowedAthleteIds('1, 2x, -3, 4,  ,5')], [1, 4, 5]);
});
