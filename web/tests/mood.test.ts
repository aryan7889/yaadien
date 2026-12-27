import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CALM, moodOf } from '../src/engine/mood.ts';

const see = (title: string, story = '') => { const m = moodOf(title, story); return [m.place, m.weather, m.time, m.festive && 'lanterns'].filter(Boolean).join(' '); };

test('the title sets the scene', () => {
  assert.equal(see('Shimla trip'), 'hills snow evening');
  assert.equal(see('शिमला की यात्रा'), 'hills snow evening');
  assert.equal(see('Goa beach holiday'), 'sea clear evening');
  assert.equal(see('Rainy day in Mumbai'), 'city rain day');
  assert.equal(see('A night in the hills'), 'hills clear night');
  assert.equal(see('How was your day?'), 'hills clear day');
  assert.equal(see('Diwali at home'), 'city clear night lanterns');
});

test('the story changes it, and the last word counts', () => {
  assert.equal(see('Trip', 'at night the bus broke down'), 'hills clear night');
  assert.equal(see('Trip', 'at night the bus broke down and in the morning we saw snow'), 'hills snow day');
  assert.equal(see('Trip', 'रात को बस खराब हो गई'), 'hills clear night');
  assert.equal(see('Shimla trip', 'It was summer'), 'hills clear evening');
});

test('what did not happen is not shown', () => {
  assert.equal(see('The snow trip', 'It did not snow that year.'), 'hills snow evening');
  assert.equal(see('Kerala', 'There was no rain'), 'sea clear evening');
  assert.equal(see('Trip', 'बारिश नहीं हुई'), 'hills clear evening');
});

test('when unsure it stays calm', () => {
  for (const title of ['', "Papa's birthday", 'We ate ice cream', 'Brain teasers']) assert.deepEqual(moodOf(title), CALM, title);
});
