import assert from 'node:assert/strict';
import test from 'node:test';
import { byDay, dayName, dayOf, neighbour } from '../src/engine/days.ts';

const at = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime() / 1000;
const told = (id: string, created_at: number) => ({ id, created_at });

test('every day has its own card, newest first, with its stories in the order they were told', () => {
  const stories = [told('d', at(2026, 11, 27, 20, 0)), told('b', at(2026, 11, 26, 23, 59)), told('c', at(2026, 11, 27, 0, 1)), told('a', at(2026, 11, 26, 8, 0))];
  assert.deepEqual(byDay(stories).map((d) => [d.day, d.stories.map((s) => s.id).join('')]), [['2026-12-27', 'cd'], ['2026-12-26', 'ab']]);
  assert.deepEqual(byDay([]), []);
});

test('today, yesterday and older days have the right name, also over a new year', () => {
  const now = at(2027, 0, 1, 0, 5);
  assert.equal(dayName(dayOf(now), now), 'Today');
  assert.equal(dayName('2026-12-31', now), 'Yesterday');
  assert.match(dayName('2026-12-30', now), /Wednesday.*30.*December.*2026/);
});

test('Play all goes through every story once and then ends', () => {
  const queue = ['a', 'b', 'c'].map((id, i) => told(id, i));
  const heard = ['a'];
  for (let next = neighbour(queue, { id: 'a', place: 0 }, 1); next; next = neighbour(queue, { id: next.id, place: queue.indexOf(next) }, 1)) heard.push(next.id);
  assert.deepEqual(heard, ['a', 'b', 'c']);
  assert.equal(neighbour(queue, { id: 'a', place: 0 }, -1), undefined);
});

test('when the story that plays is taken away, the one after it is next and none is skipped', () => {
  const left = [told('a', 0), told('c', 2)];
  assert.equal(neighbour(left, { id: 'b', place: 1 }, 1)?.id, 'c');
  assert.equal(neighbour(left, { id: 'b', place: 1 }, -1)?.id, 'a');
  assert.equal(neighbour([told('a', 0)], { id: 'b', place: 1 }, 1), undefined);
});
