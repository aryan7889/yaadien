import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { Photo } from '../api';
import boat from '../data/media/houseboat.svg';
import train from '../data/media/station.svg';
import hills from '../data/media/tea-hills.svg';
import type { Mood } from '../engine/mood.ts';
import { useMotion } from '../story/dotHelpers.ts';
import { Chai, Hanging, Mic, Peg, Sticker } from './art';
import { Scenery, Settled, type Look } from './Scenery';
import './scene.css';

type Space = Pick<Look, 'W' | 'H' | 'l' | 'r' | 't' | 'b'>;
const DRAWINGS = [hills, boat, train];

/** Where the paper is, so the background always goes round it. */
function useSpace(ref: RefObject<HTMLDivElement | null>) {
  const [space, setSpace] = useState<Space | null>(null);
  useLayoutEffect(() => {
    const room = ref.current!.closest('.studio')!, sheet = room.querySelector('.sheet')!, deck = room.querySelector('.deck')!;
    const read = () => {
      const a = room.getBoundingClientRect(), s = sheet.getBoundingClientRect(), d = deck.getBoundingClientRect();
      const next: Space = { W: a.width, H: d.top - a.top + 40, l: s.left - a.left, r: s.right - a.left, t: s.top - a.top, b: s.bottom - a.top };
      setSpace((old) => (old && (Object.keys(next) as (keyof Space)[]).every((k) => Math.abs(old[k] - next[k]) < 0.5) ? old : next));
    };
    const watch = new ResizeObserver(read);
    for (const el of [room, sheet, deck]) watch.observe(el);
    read();
    return () => watch.disconnect();
  }, [ref]);
  return space;
}

interface Props {
  mood: Mood;
  getLevel(): number;
  /** The photos everyone here shares. null: this kind of room has none, so only drawings hang there. */
  photos: Photo[] | null;
}

/** Behind the paper: a rope with the family's photos, and a view that follows the title and the story. Only decoration, so screen readers skip it. */
export const Backdrop = memo(function Backdrop({ mood, getLevel, photos }: Props) {
  const back = useRef<HTMLDivElement>(null), space = useSpace(back), { reduce } = useMotion();
  useEffect(() => {
    if (reduce) return;
    let raf = 0, level = 0, shown = '';
    // Only the lamps and stickers are told about the voice and the mouse. Telling the whole picture would make every part of it be drawn again.
    const tell = (name: string, value: string) => back.current?.querySelectorAll<HTMLElement>('[data-moves]').forEach((el) => el.style.setProperty(name, value));
    const draw = () => {
      level += (getLevel() - level) * 0.12;
      const next = level.toFixed(2);
      if (next !== shown) { shown = next; tell('--level', next); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tell('--px', (e.clientX / innerWidth * 2 - 1).toFixed(2));
      tell('--py', (e.clientY / innerHeight * 2 - 1).toFixed(2));
    };
    addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); };
  }, [getLevel, reduce]);
  const look = useMemo<Look | null>(() => space && { ...space, side: space.l, wide: space.l > 400, narrow: space.l < 150 }, [space]);
  return (
    <>
      <div ref={back} className="backdrop" data-time={mood.time} aria-hidden="true" style={{ height: space?.H }}>
        {look && <><Scenery mood={mood} {...look} /><Rope look={look} photos={photos} /></>}
      </div>
      <div className="foredrop" data-snow={mood.weather === 'snow'} aria-hidden="true">
        {look && <><Settled {...look} />{[look.l + (look.narrow ? 34 : 90), look.r - (look.narrow ? 34 : 90)].map((x, i) => <Peg key={i} x={x} y={ropeAt(look)(x)} turn={i ? -3 : 4} />)}</>}
      </div>
    </>
  );
}, (a, b) => a.mood === b.mood && a.getLevel === b.getLevel && srcs(a.photos) === srcs(b.photos));

const srcs = (photos: Photo[] | null) => photos && photos.map((p) => p.small_url).join();
const ropeAt = ({ W, t }: Space) => (x: number) => t - 24 + 16 * (1 - (2 * x / W - 1) ** 2);

/** The paper and the photos hang on one rope. Its lights glow with the voice. */
function Rope({ look, photos }: { look: Look; photos: Photo[] | null }) {
  const y = ropeAt(look), { W, side, b, wide, narrow } = look, bulbs = Array.from({ length: Math.round(W / 62) }, (_, i) => (i + 0.5) * 62).filter((x) => x < W);
  const at = wide ? [side * 0.27, side * 0.72] : [side * 0.5], w = Math.min(158, side - 74);
  const picture = (n: number) => photos?.[n]?.small_url ?? (n < DRAWINGS.length ? DRAWINGS[n]! : photos ? null : hills);
  return <>
    <svg className="sc-fill"><path d={`M0 ${y(0)}Q${W / 2} ${y(W / 2) * 2 - y(0)} ${W} ${y(W)}`} className="sc-rope" />
      <path className="sc-wire" d={bulbs.map((x, i) => `${i ? '' : `M${x - 31} ${y(x - 31)}`}Q${x} ${y(x) + 22} ${x + 31} ${y(x + 31)}`).join('')} />
      <g data-moves="">{bulbs.map((x, i) => <g key={x} className="sc-bulb" style={{ '--n': i % 3 } as CSSProperties}><circle className="sc-halo" cx={x} cy={y(x) + 19} r="17" /><circle cx={x} cy={y(x) + 18} r="4.6" /></g>)}</g></svg>
    {!narrow && <>
      {at.flatMap((x, i) => [x, W - x].map((px, k) => <Hanging key={`${i}${k}`} x={px} y={y(px)} w={w} turn={(k ? 1 : -1) * (2.5 - i * 4)} n={i * 2 + k} src={picture(i * 2 + k)}><Peg x={w / 2} y={14} turn={k ? 5 : -4} /></Hanging>))}
      <Sticker name="mic" x={side * 0.5} y={b - 92} w={82} box={[100, 162]} turn={-9}><Mic /></Sticker>
      <Sticker name="chai" x={W - side * 0.5} y={b - 84} w={82} box={[92, 124]} turn={7}><Chai /></Sticker>
    </>}
  </>;
}
