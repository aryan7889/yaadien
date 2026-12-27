import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeWords, writeOn } from '../src/engine/pen.ts';

const run = (letters: number[], seconds: number, at = 0) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    const next = writeOn(at, letters, 1 / 60);
    assert.ok(next >= at && next <= letters.length);
    at = next;
  }
  return at;
};

test('the pen writes every word and then waits at the end', () => {
  assert.equal(run([3, 5, 2], 3), 3);
  assert.equal(writeOn(3, [3, 5, 2], 1), 3);
  assert.equal(writeOn(0, [], 1), 0);
  assert.equal(writeOn(0, [3], 0), 0);
});

test('a word takes time, and a pen that is far behind catches up', () => {
  const at = run([10], 0.1);
  assert.ok(at > 0 && at < 1);
  assert.equal(run(Array(60).fill(5), 6), 60); // 300 letters, which would take 21 seconds at the calm speed
});

test('when words are taken back the pen moves to the new end', () => assert.equal(writeOn(7.5, [3, 3], 0.1), 2));

test('the newest words wait until they settle, and written words stay', () => {
  const live = (stable: string, tentative: string) => ({ id: 'a', speakerId: 'me', startMs: 0, stable, tentative });
  assert.equal(safeWords(live('we went', 'to man'), 0, false), 2);
  assert.equal(safeWords(live('we went', 'to Manali'), 2, true), 4);
  assert.equal(safeWords(live('we', 'want to Manali by'), 4, false), 4);
  assert.equal(safeWords(live('', 'we'), 4, false), 1);
});
