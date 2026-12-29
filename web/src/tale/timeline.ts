/** When everything in the scroll story happens. `s` is the scroll position in screens: 0 at the top, END at the last picture. No browser here, so tests can read it. */
export const END = 18;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** 0 before `from`, 1 after `to`, and soft at both ends. */
export const ramp = (s: number, from: number, to: number) => { const t = clamp((s - from) / (to - from)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A camera looks at the point x, y of the drawn world and shows `v` units of height. That point sits at ax, ay of the screen. */
export interface Camera { x: number; y: number; v: number; ax: number; ay: number }
type Scene = { id: string; from: number; to: number; wide: Camera; tall: Camera };
const cam = (x: number, y: number, v: number, ax: number, ay: number): Camera => ({ x, y, v, ax, ay });

/** Between `from` and `to` the camera rests, so the words can be read. `tall` is for phones: words at the top, picture below. */
export const SCENES: Scene[] = [
  { id: 'hero', from: 0, to: 0.45, wide: cam(0, -560, 2700, 0.5, 0.79), tall: cam(0, -560, 2350, 0.5, 0.74) },
  { id: 'dark', from: 1.5, to: 2, wide: cam(0, -560, 1750, 0.7, 0.62), tall: cam(0, -560, 2050, 0.5, 0.71) },
  { id: 'nani', from: 2.9, to: 3.5, wide: cam(-60, -130, 560, 0.72, 0.68), tall: cam(-40, -130, 620, 0.5, 0.76) },
  { id: 'papa', from: 4.4, to: 5, wide: cam(500, -500, 760, 0.27, 0.55), tall: cam(490, -480, 860, 0.5, 0.72) },
  { id: 'meera', from: 5.9, to: 6.5, wide: cam(-150, -1270, 900, 0.5, 0.8), tall: cam(-150, -1270, 900, 0.5, 0.78) },
  { id: 'kabir', from: 7.4, to: 8, wide: cam(250, -510, 620, 0.73, 0.55), tall: cam(250, -500, 800, 0.5, 0.72) },
  { id: 'sky', from: 9, to: 9.7, wide: cam(0, -2300, 1500, 0.3, 0.4), tall: cam(0, -2300, 1700, 0.5, 0.56) },
  { id: 'hush', from: 10.6, to: 11, wide: cam(240, -210, 640, 0.3, 0.52), tall: cam(240, -210, 640, 0.5, 0.71) },
  { id: 'missed', from: 11.4, to: 12.1, wide: cam(240, -215, 520, 0.28, 0.52), tall: cam(240, -210, 560, 0.5, 0.71) },
  { id: 'card', from: 13.2, to: 14.3, wide: cam(0, -2300, 1700, 0.72, 0.5), tall: cam(0, -2300, 1700, 0.5, 0.62) },
  { id: 'part', from: 15.4, to: 16.3, wide: cam(0, -560, 2700, 0.5, 0.79), tall: cam(80, -560, 3900, 0.5, 0.82) },
  { id: 'end', from: 17.4, to: END, wide: cam(0, -620, 2700, 0.5, 0.78), tall: cam(0, -620, 2500, 0.5, 0.77) },
];

export function cameraAt(s: number, tall: boolean): Camera {
  const view = (n: number) => SCENES[n]![tall ? 'tall' : 'wide'];
  const next = SCENES.findIndex((c) => s < c.from);
  if (next === -1) return view(SCENES.length - 1);
  if (next === 0) return view(0);
  const before = SCENES[next - 1]!, a = view(next - 1), b = view(next), t = ramp(s, before.to, SCENES[next]!.from);
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), v: Math.exp(mix(Math.log(a.v), Math.log(b.v), t)), ax: mix(a.ax, b.ax, t), ay: mix(a.ay, b.ay, t) };
}

/** How visible a scene's words are. The first words are there at once and the last ones stay. */
export function wordsAt(id: string, s: number) {
  const { from, to } = SCENES.find((c) => c.id === id)!;
  return (from === 0 ? 1 : ramp(s, from - 0.3, from)) * (to === END ? 1 : 1 - ramp(s, to + 0.05, to + 0.35));
}

/** For people who asked for less movement: the nearest resting scene, so nothing flies. */
export function restingPlace(s: number) {
  let best = 0, gap = Infinity;
  for (const { from, to } of SCENES) {
    const d = s < from ? from - s : s > to ? s - to : 0;
    if (d < gap) { gap = d; best = from === 0 ? 0 : to; }
  }
  return best;
}
