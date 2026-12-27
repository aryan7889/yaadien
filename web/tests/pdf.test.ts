import assert from 'node:assert/strict';
import test from 'node:test';
import { fileName, pdfOf } from '../src/scrapbook/pdf.ts';

const latin = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');

test('a downloaded postcard has every page, and its table points at each part', () => {
  const page = { jpeg: new Uint8Array([255, 216, 0, 10, 255, 217]), width: 200, height: 100, points: 150 };
  const file = latin(pdfOf([page, page, page], 'शिमला'));
  assert.match(file, /\/Count 3 /);
  assert.equal(file.match(/\/MediaBox \[0 0 150\.00 75\.00\]/g)?.length, 3);
  assert.ok(file.includes('<FEFF0936093f092e0932093e>'));
  const starts = [...file.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(starts.length, 12);
  starts.forEach((at, i) => assert.ok(file.slice(at).startsWith(`${i + 1} 0 obj`)));
  assert.ok(file.slice(Number(/startxref\n(\d+)/.exec(file)![1])).startsWith('xref'));
});

test('a file name keeps its script and loses what a computer refuses', () => {
  assert.equal(fileName('शिमला: 2019/20?', 'Papa’s postcard'), 'शिमला 2019 20 - Papa’s postcard.pdf');
  assert.equal(fileName('...'), 'Postcard.pdf');
});
