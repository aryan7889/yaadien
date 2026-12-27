import type { LiveUtterance } from '../state/types.ts';

/** Letters a second. About as fast as people talk; far behind, the pen hurries. */
const CALM = 14, MOST = 160;

export const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

/** Moves the pen on. at: words written, with the part of the word it is in. letters: the length of every word on the page. */
export function writeOn(at: number, letters: number[], seconds: number) {
  if (at >= letters.length) return letters.length; // words were taken back
  let word = Math.floor(at), part = at - word;
  const behind = letters.slice(word).reduce((sum, n) => sum + n, 0) - part * letters[word]!;
  let left = seconds * Math.min(MOST, CALM + behind * 0.9);
  while (word < letters.length) {
    const rest = (1 - part) * letters[word]!;
    if (left < rest) return word + part + left / letters[word]!;
    left -= rest;
    part = 0;
    word++;
  }
  return word;
}

/** How many words of the sentence being heard are safe to write. The newest may still change, so they wait until nothing
 *  changed for a moment. before: how many were written already; those are never taken off the page again. */
export function safeWords(live: LiveUtterance, before: number, settled: boolean) {
  const stable = wordsOf(live.stable).length, all = stable + wordsOf(live.tentative).length;
  return settled ? all : Math.min(all, Math.max(stable, before));
}
