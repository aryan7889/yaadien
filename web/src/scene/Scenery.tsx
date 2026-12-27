import type { CSSProperties } from 'react';

/** Where the paper is inside the room. side: the free space next to it. */
export interface Look { W: number; H: number; l: number; r: number; t: number; b: number; side: number; wide: boolean; narrow: boolean }
const v = (o: Record<string, number | string>) => o as CSSProperties;
const many = <T,>(n: number, f: (i: number) => T) => Array.from({ length: Math.max(0, Math.ceil(n)) }, (_, i) => f(i));
/** The same picture every time: no real chance, so nothing jumps when the page is drawn again. */
const dice = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** A city on Diwali night: stars, lit windows and lanterns. No moon, because Diwali is the night of the new moon. */
export function Scenery({ W, H, t, b, side, narrow }: Look) {
  const floor = H - 36, h = b - t;
  return <>
    <svg className="sc-fill">
      <g className="sc-stars">{many(5, (n) => <g key={n} className="sc-star" style={v({ '--n': n })}>{many(W / 80, (k) => { const i = k * 5 + n; return <circle key={i} cx={dice(i, 1) * W} cy={dice(i, 5) * H * 0.62} r={0.7 + dice(i, 6) * 1.1} />; })}</g>)}</g>
        {[0, 1].map((row) => many(W / 58 + 1, (i) => { const w = 44 + dice(i, row + 10) * 18, x = i * 58 - row * 24, up = (row ? 70 : 130) + dice(i, row + 12) * (row ? 90 : 130), y = floor - up; return <g key={`${row}${i}`}><rect className={row ? 'sc-near' : 'sc-far'} x={x} y={y} width={w} height={up + 40} />{many(up / 22 - 1, (n) => [0, 1, 2].map((c) => dice(i * 31 + n * 7 + c, row) > 0.55 && <rect key={`${n}${c}`} className="sc-pane" x={x + 7 + c * 12} y={y + 9 + n * 21} width="6" height="9" />))}</g>; }))}
    </svg>
    <div className="sc-lanterns">{many(narrow ? 3 : 10, (i) => <i key={i} style={v({ left: i % 2 ? W - side * dice(i, 40) * 0.9 - 20 : side * dice(i, 41) * 0.85, top: t + h * (0.3 + dice(i, 42) * 0.55), '--s': `${9 + dice(i, 43) * 8}s`, '--z': 0.55 + dice(i, 44) * 0.6 })} />)}</div>
  </>;
}
