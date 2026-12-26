import assert from 'node:assert/strict';
import test from 'node:test';
import { albumPages, type Chapter, type AlbumPhoto } from '../src/scrapbook/albumPages.ts';

const photos = (who: string, n: number): AlbumPhoto[] => Array.from({ length: n }, (_, i) => ({ id: `${who}-${i}`, caption: '' }));
const points = (who: string, n: number) => Array.from({ length: n }, (_, i) => ({ ref: `${who}p${i}`, text: `line ${i}`, clip_url: `${who}/${i}` }));

test('every photo is in the album once, on the pages of the person who added it', () => {
  for (const wide of [true, false]) for (const n of [0, 1, 2, 3, 5, 8, 41]) for (const said of [0, 1, 2, 6, 30]) {
    const chapters: Chapter<AlbumPhoto>[] = ['a', 'b', 'c'].map((id, i) => ({ member_id: id, photos: photos(id, n + i), points: points(id, said) }));
    const pages = albumPages(chapters, [], wide);
    assert.deepEqual(pages.flatMap((p) => [...p.photos, ...p.more].map((x) => x.id)), chapters.flatMap((c) => c.photos.map((x) => x.id)));
    for (const p of pages) {
      assert.ok(p.photos.length + p.points.length, 'an empty page');
      assert.ok([p.photos, p.more, p.points].every((l) => l.length <= 2) && !(p.points.length && p.more.length));
      assert.ok([...p.photos, ...p.more].every((x) => x.id.startsWith(p.member_id)) && p.points.every((x) => x.ref.startsWith(p.member_id)));
    }
  }
});

test('words are never repeated, stay in order, and are the same on a phone and a laptop', () => {
  for (const n of [0, 1, 2, 3, 7]) for (const said of [1, 2, 5, 12]) {
    const [wide, phone] = [true, false].map((w) => albumPages([{ member_id: 'a', photos: photos('a', n), points: points('a', said) }], [], w).flatMap((p) => p.points.map((x) => x.ref)));
    assert.deepEqual(wide, phone);
    assert.equal(wide!.length, Math.min(said, Math.max(2, n)));
    assert.deepEqual(wide, points('a', said).map((p) => p.ref).filter((r) => wide!.includes(r)));
  }
});

test('a point that shares a word with a caption is chosen, but a name alone is no reason', () => {
  const story = points('a', 9).map((p, i) => ({ ...p, text: i === 7 ? 'We made a snowman together' : i === 5 ? 'Priya was late' : `line ${i}` }));
  const chosen = (caption: string) => albumPages([{ member_id: 'a', photos: [{ id: 'a-0', caption }], points: story }], ['Priya'], true).flatMap((p) => p.points.map((x) => x.ref));
  assert.ok(chosen('Our snowman!').includes('ap7'));
  assert.deepEqual(chosen('Priya'), chosen(''));
});
