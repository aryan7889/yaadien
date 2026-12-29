import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraAt, END, restingPlace, SCENES, wordsAt } from '../src/tale/timeline.ts';

test('scenes follow each other, and only one scene has words at a time', () => {
  SCENES.forEach((c, i) => { assert.ok(c.from < c.to); if (i) assert.ok(c.from > SCENES[i - 1]!.to); });
  for (let s = 0; s <= END; s += 0.01) assert.ok(SCENES.filter((c) => wordsAt(c.id, s) > 0.5).length <= 1, `two at ${s}`);
});

test('words are fully there while the camera rests', () => {
  for (const c of SCENES) for (const s of [c.from, (c.from + c.to) / 2, c.to]) {
    assert.equal(wordsAt(c.id, s), 1);
    assert.deepEqual(cameraAt(s, false), cameraAt(c.from, false));
  }
});

test('the camera never jumps', () => {
  for (const tall of [true, false]) for (let s = 0; s < END; s += 0.01) {
    const a = cameraAt(s, tall), b = cameraAt(s + 0.01, tall);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) / a.v < 0.12, `jump at ${s}`);
  }
});

test('with less movement every scroll position shows a resting scene', () => {
  for (let s = 0; s <= END; s += 0.1) assert.ok(SCENES.some((c) => wordsAt(c.id, restingPlace(s)) === 1));
});
