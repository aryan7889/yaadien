/** Which photos and words go on which page of the album. Plain code: every photo is in it exactly once, on the pages of the
 *  person who added it and next to that person's own words. It never says that a photo shows what the words tell. */
import type { BookPoint } from './pages.ts';

export interface AlbumPhoto { id: string; caption: string }
export interface Chapter<P extends AlbumPhoto> { member_id: string; photos: P[]; points: BookPoint[] }
/** One open page. right holds photos only when there are no more words to show. */
export interface AlbumPage<P extends AlbumPhoto> { member_id: string; photos: P[]; points: BookPoint[]; more: P[] }

const wordsOf = (text: string) => new Set((text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).filter((w) => w.length > 3));

/** Some of a person's words, in the order they were told: one for each photo, and at least two. A point that shares a word with a
 *  caption comes first; the others are spread over the whole story. The postcards have all of them. */
function choose({ photos, points }: Chapter<AlbumPhoto>, common: Set<string>): BookPoint[] {
  const wanted = Math.min(points.length, Math.max(2, photos.length));
  const chosen = new Set<BookPoint>();
  for (const photo of photos) {
    const caption = [...wordsOf(photo.caption)].filter((w) => !common.has(w));
    const match = points.find((p) => { const said = wordsOf(p.text); return !chosen.has(p) && caption.some((w) => said.has(w)); });
    if (match) chosen.add(match);
  }
  const others = points.filter((p) => !chosen.has(p)), free = wanted - chosen.size;
  for (let i = 0; i < free; i++) chosen.add(others[Math.floor((i * others.length) / free)]!);
  return points.filter((p) => chosen.has(p));
}

/** names: words that are in many captions and say nothing about which story a photo belongs to. */
export function albumPages<P extends AlbumPhoto>(chapters: Chapter<P>[], names: string[], wide: boolean): AlbumPage<P>[] {
  const common = new Set(names.flatMap((n) => [...wordsOf(n)])), half = wide ? 2 : 1;
  return chapters.flatMap((chapter) => {
    const photos = [...chapter.photos], points = choose(chapter, common), pages: AlbumPage<P>[] = [];
    while (photos.length || points.length) {
      const mine = photos.splice(0, half);
      const said = points.splice(0, wide || !photos.length ? 2 : 1);
      pages.push({ member_id: chapter.member_id, photos: mine, points: said, more: said.length ? [] : photos.splice(0, half) });
    }
    return pages;
  });
}
