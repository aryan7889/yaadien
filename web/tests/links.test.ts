import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, screenOf } from '../src/engine/links.ts';

test('a secret is behind the #, and is still the same screen', () => {
  assert.equal(screenOf('/join', '#a_B-9'), '/join/a_B-9');
  assert.equal(screenOf('/start', '#code'), '/start/code');
  assert.equal(addressOf('/join/a_B-9'), '/join#a_B-9');
  for (const screen of ['/join/a_B-9', '/start/code']) {
    const url = new URL(addressOf(screen), 'https://made-up.example');
    assert.equal(screenOf(url.pathname, url.hash), screen);
    assert.ok(!url.pathname.includes(screen.split('/')[2]!), 'the part that is sent holds no secret');
  }
});

test('an older link still opens', () => {
  assert.equal(screenOf('/join/old', ''), '/join/old');
  assert.equal(screenOf('/start/old/', ''), '/start/old');
});

test('other screens and links without a secret stay as they are', () => {
  for (const path of ['/', '/starters', '/c/1/postcards', '/new/board']) assert.equal(addressOf(screenOf(path, '#x')), path);
  assert.equal(screenOf('/join', ''), '/join');
  assert.equal(addressOf('/join'), '/join');
});
