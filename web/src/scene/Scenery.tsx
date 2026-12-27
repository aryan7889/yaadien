import type { CSSProperties } from 'react';
import type { Mood } from '../engine/mood.ts';
import { Falling } from './Falling';

/** Where the paper is inside the room. side: the free space next to it. */
export interface Look { W: number; H: number; l: number; r: number; t: number; b: number; side: number; wide: boolean; narrow: boolean }
const v = (o: Record<string, number | string>) => o as CSSProperties;
const many = <T,>(n: number, f: (i: number) => T) => Array.from({ length: Math.max(0, Math.ceil(n)) }, (_, i) => f(i));
/** The same picture every time: no real chance, so nothing jumps when the page is drawn again. */
export const dice = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** One place, drawn for every weather and time of day. A change fades over, it never jumps. */
export function Scenery({ mood, W, H, t, b, side, narrow }: Look & { mood: Mood }) {
  const floor = H - 36, h = b - t, ridge = (up: number, amp: number, k: number) => (x: number) => floor - up - amp * (Math.sin(x / 210 + k) + 0.55 * Math.sin(x / 93 + k * 2.3) + 0.2 * Math.sin(x / 37 + k * 5));
  const land = (y: (x: number) => number) => `M0 ${H}${many(W / 14 + 2, (i) => `L${i * 14} ${y(i * 14).toFixed(1)}`).join('')}V${H}Z`;
  const far = ridge(205, 40, 1.1), mid = ridge(150, 34, 3.4), near = ridge(62, 20, 5.2), sea = floor - 168;
  const edges = (fs: number[]) => (narrow ? [] : fs.flatMap((f, i) => [[side * f, i], [W - side * f, i + fs.length]])) as [number, number][];
  const peaks = many(W / 190 + 1, (i) => ({ x: i * 190 + dice(i, 2) * 60 - 30, up: 270 + dice(i, 3) * 90, w: 150 + dice(i, 4) * 50 }));
  return <div className="scenery" data-place={mood.place} data-weather={mood.weather} data-time={mood.time} data-festive={mood.festive}>
    <i className="sc-sky" data-is="day" /><i className="sc-sky" data-is="evening" /><i className="sc-sky" data-is="night" />
    <svg className="sc-fill">
      <g className="sc-stars">{many(5, (n) => <g key={n} className="sc-star" style={v({ '--n': n })}>{many(W / 80, (k) => { const i = k * 5 + n; return <circle key={i} cx={dice(i, 1) * W} cy={dice(i, 5) * H * 0.62} r={0.7 + dice(i, 6) * 1.1} />; })}</g>)}</g>
      <g className="sc-sun"><circle cx={side * 0.3} cy={t + h * 0.46} r="52" opacity=".18" /><circle cx={side * 0.3} cy={t + h * 0.46} r="30" /></g>
      <g className="sc-moon"><circle cx={W - side * 0.28} cy={t + h * 0.46} r="46" opacity=".1" /><path d={`M${W - side * 0.28 + 6} ${t + h * 0.46 - 26}a26 26 0 1 0 20 38a21 21 0 0 1-20-38Z`} /></g>
      <g className="sc-clouds">{[[side * 0.6, t + h * 0.5, 1], [W - side * 0.55, t + h * 0.42, 1.2], [W - side * 0.1, t + h * 0.62, 0.8], [W * 0.62, 34, 1]].slice(0, W < 1100 ? 3 : 4).map(([x, y, z]) => <path key={x} transform={`translate(${x} ${y}) scale(${z})`} d="M-46 14a15 15 0 0 1 4-29a24 24 0 0 1 44-7a19 19 0 0 1 32 13a12 12 0 0 1 2 23Z" />)}</g>
      <g className="sc-place" data-is="hills">
        <g className="sc-peaks">{peaks.map(({ x, up, w }) => <g key={x}><path className="sc-rock" d={`M${x - w} ${floor}L${x} ${floor - up}L${x + w} ${floor}Z`} /><path className="sc-cap" d={`M${x} ${floor - up}l${w * 0.3} ${up * 0.3}l-${w * 0.13} -${up * 0.05}l-${w * 0.09} ${up * 0.09}l-${w * 0.12} -${up * 0.08}l-${w * 0.12} ${up * 0.06}l-${w * 0.14} -${up * 0.02}Z`} /></g>)}</g>
        <path className="sc-far" d={land(far)} /><path className="sc-mid" d={land(mid)} />
        {edges([0.12, 0.3, 0.46, 0.8, 0.93]).map(([x, i]) => { const y = mid(x) + 16 + (i % 3) * 13, w = 24 + (i % 3) * 5; return <g key={x}><rect className="sc-wall" x={x - w / 2} y={y} width={w} height="18" /><path className="sc-roof" d={`M${x - w / 2 - 4} ${y}L${x} ${y - 13}L${x + w / 2 + 4} ${y}Z`} /><path className="sc-pane" d={`M${x - 7} ${y + 5}h5v7h-5ZM${x + 2} ${y + 5}h5v7h-5Z`} /></g>; })}
        <path className="sc-near" d={land(near)} />
        {many(W / 46, (i) => { const x = i * 46 + (i * 17) % 23, y = near(x) + 5, q = 26 + (i * 13) % 22; return <g key={i}><path className="sc-pine" d={`M${x} ${y - q}l${q * 0.26} ${q}h-${q * 0.52}Z`} /><path className="sc-tip" d={`M${x} ${y - q}l${q * 0.13} ${q * 0.5}l-${q * 0.13} -${q * 0.1}l-${q * 0.13} ${q * 0.1}Z`} /></g>; })}
      </g>
      <g className="sc-place" data-is="sea">
        <path className="sc-cape" d={`M0 ${sea}V${sea - 26}Q${side * 0.7} ${sea - 40} ${side * 1.3} ${sea}ZM${W} ${sea}V${sea - 44}Q${W - side * 0.5} ${sea - 34} ${W - side} ${sea}Z`} /><rect className="sc-water" x="0" y={sea} width={W} height={H - sea} />
        {many(W / 60, (i) => <path key={i} className="sc-wave" style={v({ '--n': i % 4 })} d={`M${dice(i, 7) * W} ${sea + 14 + dice(i, 8) * 100}q9-6 18 0t18 0`} />)}
        <g className="sc-dhow" transform={`translate(${W - side * 0.8} ${sea + 22})`}><path d="M-30 0h60l-10 13h-40Z" /><path className="sc-sail" d="M-2-4V-50q30 22 24 46Z" /></g>
        <path className="sc-sand" d={`M0 ${H}V${floor - 34}Q${W * 0.25} ${floor - 62} ${W * 0.5} ${floor - 26}T${W} ${floor - 40}V${H}Z`} />
        {!narrow && [[side * 0.13, 1], [W - side * 0.1, -1]].map(([x, d]) => <g key={x} className="sc-palm" transform={`translate(${x} ${floor - 20}) scale(${d} 1)`}><path d="M0 0C-4-60 4-110 22-150" strokeWidth="8" /><path d="M22-150c18-18 44-18 58 4M22-150c-18-20-46-16-58 6M22-150c24-6 42 10 46 32M22-150c-22-4-40 12-42 34M22-150c4-22 20-34 38-34" strokeWidth="7" /></g>)}
      </g>
      <g className="sc-place" data-is="city">
        {[0, 1].map((row) => many(W / 58 + 1, (i) => { const w = 44 + dice(i, row + 10) * 18, x = i * 58 - row * 24, up = (row ? 70 : 130) + dice(i, row + 12) * (row ? 90 : 130), y = floor - up; return <g key={`${row}${i}`}><rect className={row ? 'sc-near' : 'sc-far'} x={x} y={y} width={w} height={up + 40} />{many(up / 22 - 1, (n) => [0, 1, 2].map((c) => dice(i * 31 + n * 7 + c, row) > 0.55 && <rect key={`${n}${c}`} className="sc-pane" x={x + 7 + c * 12} y={y + 9 + n * 21} width="6" height="9" />))}</g>; }))}
      </g>
    </svg>
    <Falling kind="snow" on={mood.weather === 'snow'} W={W} H={H} />
    <Falling kind="rain" on={mood.weather === 'rain'} W={W} H={H} />
    <div className="sc-lanterns">{many(narrow ? 3 : 10, (i) => <i key={i} style={v({ left: i % 2 ? W - side * dice(i, 40) * 0.9 - 20 : side * dice(i, 41) * 0.85, top: t + h * (0.3 + dice(i, 42) * 0.55), '--s': `${9 + dice(i, 43) * 8}s`, '--z': 0.55 + dice(i, 44) * 0.6 })} />)}</div>
  </div>;
}
/** Snow that settles on the top edge of the paper. */
export const Settled = ({ l, r, t }: Look) => { const w = r - l; return <svg className="sc-settled" style={{ left: l, top: t - 13, width: w }} viewBox={`0 0 ${w} 26`}><path d={`M0 16${many(w / 40, (i) => `Q${i * 40 + 20} ${2 + dice(i, 50) * 7} ${Math.min(w, i * 40 + 40)} ${10 + dice(i, 51) * 3}`).join('')}L${w} 17Q${w * 0.9} 24 ${w * 0.78} 16T${w * 0.5} 18T${w * 0.2} 17T0 18Z`} /></svg>; };
