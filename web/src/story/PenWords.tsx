import { Fragment, useEffect, useLayoutEffect, useRef } from 'react';
import { wordsOf, writeOn } from '../engine/pen.ts';

interface Props {
  /** What was said, in order. A line keeps its id while it grows. */
  lines: { id: string; text: string }[];
  /** The person is speaking, or could any moment. Without it everything is on the page at once. */
  writing: boolean;
  getLevel(): number;
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The speaker's words, written by a pen. Every word has its place from the start and is uncovered under the nib, so nothing jumps
 *  and every script stays whole. A screen reader gets the plain text. */
export function PenWords({ lines, writing, getLevel }: Props) {
  const page = useRef<HTMLDivElement>(null), pen = useRef<HTMLSpanElement>(null);
  const words = useRef<HTMLElement[]>([]), letters = useRef<number[]>([]), at = useRef(0);

  useLayoutEffect(() => {
    words.current = [...page.current!.querySelectorAll<HTMLElement>('.pen-word')];
    letters.current = words.current.map((w) => w.textContent!.length);
    if (!writing || still()) at.current = words.current.length;
    at.current = Math.min(at.current, words.current.length);
    words.current.forEach((w, i) => { if (i < Math.floor(at.current)) finish(w); });
  }, [lines, writing]);

  useEffect(() => {
    const calm = still(), nib = { x: 0, y: 0, lift: 1, placed: false };
    let frame = 0, last = performance.now();
    const draw = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000), all = words.current, from = Math.floor(at.current);
      last = now;
      at.current = writeOn(at.current, letters.current, seconds);
      const word = Math.floor(at.current), part = at.current - word, busy = word < all.length;
      for (let i = from; i < word; i++) finish(all[i]!);
      const here = all[busy ? word : all.length - 1];
      const rtl = !!here && getComputedStyle(here).direction === 'rtl';
      let x = 2, y = 29;
      if (here) {
        const along = busy ? part * here.offsetWidth : here.offsetWidth + 7;
        x = here.offsetLeft + (rtl ? here.offsetWidth - along : along);
        y = here.offsetTop + here.offsetHeight * 0.72;
        if (busy) {
          here.dataset.now = '';
          const hidden = `${(100 - part * 100).toFixed(1)}%`; // a little room above and below for tall letters
          here.style.clipPath = rtl ? `inset(-40% -10% -40% ${hidden})` : `inset(-40% ${hidden} -40% -10%)`;
        }
      }
      // The nib follows the word and rises between words; while it waits it stirs with the voice.
      const voice = Math.min(1, getLevel()), near = Math.abs(y - nib.y) < 6 && Math.abs(x - nib.x) < 60, ease = nib.placed ? 1 - Math.exp(-seconds * (near ? 90 : 24)) : 1;
      nib.x += (x - nib.x) * ease;
      nib.y += (y - nib.y) * ease;
      nib.lift += ((busy ? 0 : 1) - nib.lift) * (1 - Math.exp(-seconds * 9));
      nib.placed = true;
      const t = now / 1000, stroke = busy ? Math.sin(t * 31) * 5 : Math.sin(t * 2) * 1.2 + Math.sin(t * 17) * voice * 2.5;
      const turn = busy ? Math.sin(t * 15) * 3 : Math.sin(t * 1.3) * 1.5 + voice * 3;
      if (!pen.current) return; // the recording ended between two frames
      const { style } = pen.current;
      style.transform = `translate(${nib.x + nib.lift * (rtl ? -9 : 5)}px, ${nib.y + (calm ? 0 : stroke) - nib.lift * 7}px) rotate(${calm ? 0 : turn}deg)`;
      style.setProperty('--lift', nib.lift.toFixed(2));
      if (!calm) frame = requestAnimationFrame(draw);
    };
    if (writing) draw(last);
    // Without motion the pen only moves to its new place when words arrive.
    return () => cancelAnimationFrame(frame);
  }, [writing, getLevel, still() ? lines : null]);

  return (
    <div className="pen-page" ref={page}>
      {lines.map((line) => (
        <p key={line.id} dir="auto">{wordsOf(line.text).map((w, i) => <Fragment key={i}><span className="pen-word">{w}</span>{' '}</Fragment>)}</p>
      ))}
      {writing && <span className="pen" ref={pen} aria-hidden="true"><Pen /></span>}
    </div>
  );
}

function finish(word: HTMLElement) {
  if ('written' in word.dataset) return;
  word.dataset.written = '';
  delete word.dataset.now;
  word.style.clipPath = '';
}

/** A small fountain pen. The tip of the nib is at 0, 0. */
function Pen() {
  return (
    <svg viewBox="-8 -60 68 68">
      <path className="pen-shade" d="M0 0 L9 -7 L48 -32 Q54 -34 51 -27 L13 -2Z" />
      <g transform="rotate(40)">
        <path className="pen-barrel" d="M-4.4 -27 H4.4 L4.8 -58 Q4.6 -67 0 -69 Q-4.6 -67 -4.8 -58Z" />
        <path className="pen-shine" d="M-2 -31 L-2.2 -58" />
        <path className="pen-metal" d="M-4.5 -29.500 H4.5 V-27 H-4.5Z M-4.700 -52 H4.700 V-50.500 H-4.700Z M3.4 -51 H5.800 L5.400 -36 Q4.900 -34 4.400 -36Z" />
        <path className="pen-grip" d="M-4.2 -27 H4.2 L3.300 -17.500 H-3.300Z" />
        <path className="pen-metal" d="M0 0 L-3.600 -11 Q-4 -15 -3 -17.500 H3 Q4 -15 3.600 -11Z" />
        <path className="pen-slit" d="M0 -1.500 V-10" />
        <circle className="pen-slit" cx="0" cy="-11" r="0.9" />
      </g>
    </svg>
  );
}
