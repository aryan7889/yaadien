/** The reel from the first second to the last: which camera sees what, how everyone feels, and the words. */
import * as T from 'three';
import { at as put, both, box, clamp, dice, dot, line, mix, out, seg, spring, TEXT, type G } from '../kit.ts';
import type { V3 } from './clay.ts';
import { city, cityProps, cityState } from './city.ts';
import { H, LENGTH, spot, W, type Camera, type Picture, type View } from './engine.ts';
import { flight, flightAt, path } from './flight.ts';
import { home, homeProps, homeState } from './home.ts';
import { paper, stage, stageX } from './stage.ts';
import { SCREENS, type ScreenId } from './screens.ts';

const FOLDER = '/film/plates/reel';
let village: ReturnType<typeof home>, town: ReturnType<typeof city>, sky: ReturnType<typeof flight>, desk: ReturnType<typeof stage>;
const pictures = new Map<string, HTMLImageElement>();
async function picture(name: string) { let i = pictures.get(name); if (!i) { i = new Image(); i.src = `${FOLDER}/${name}.jpg`; await i.decode(); if (pictures.size > 90) pictures.delete(pictures.keys().next().value!); pictures.set(name, i); } return i; }
const texture = (image: HTMLImageElement) => { const t = new T.Texture(image); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
const logo = (g: G, x: number, y: number, s: number, colour: string) => [[5, 6], [11, 14], [17, 20], [23, 8]].forEach(([a, h]) => line(g, [[x + (a! - 14) * s, y - (h! / 2) * s], [x + (a! - 14) * s, y + (h! / 2) * s]], colour, 2.5 * s));

export async function ready(_: Camera) {
  village = home(); town = city(); if (Number(new URLSearchParams(location.search).get('at')?.split(',')[0] ?? 0) >= 100) return;
  const names = ['family', 'kitchen', 'mangoes', 'home', 'papa'], images = await Promise.all(names.map((n) => picture(`photos/${n}`))), photos = Object.fromEntries(names.map((n, i) => [n, texture(images[i]!)]));
  homeState.frame = photos.family!; (cityProps.frame!.material as T.MeshStandardMaterial).map = photos.family!;
  const cover = await picture('card/3'), front = paper(1500, 1000, (g) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, 1500, 1000); g.save(); g.beginPath(); g.rect(46, 46, 1408, 908); g.clip(); g.drawImage(images[3]!, 0, 0, 1080, 810, 46, -60, 1408, 1056); g.restore(); });
  const back = paper(1500, 1000, (g) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, 1500, 1000); line(g, [[760, 120], [760, 880]], '#b9c7b8', 5); for (let i = 0; i < 4; i++) line(g, [[850, 520 + i * 95], [1390, 520 + i * 95]], '#b9c7b8', 4); g.fillStyle = '#1b2c3d'; g.font = "64px 'Segoe Print', cursive"; ['The first mango', 'was ripe this', 'morning. We kept', 'the biggest one', 'for you.'].forEach((l, i) => g.fillText(l, 100, 260 + i * 120)); box(g, 1170, 110, 230, 280, 8, '#2f6b52'); logo(g, 1285, 250, 7, '#a6d8b9'); });
  const book = paper(904, 1258, (g) => { g.beginPath(); g.roundRect(0, 0, 904, 1258, 34); g.clip(); g.drawImage(cover, 38, 434, 904, 1258, 0, 0, 904, 1258); });
  sky = flight(front, back); desk = stage(photos, book, front, back);
}
/** The app's pages, each on its place in the reel. */
const film = async (id: ScreenId, t: number) => picture(`${id}/${clamp(Math.round((t + 0.6) * 30), 0, Math.round(SCREENS[id].long * 30) - 1)}`);
export async function prepare(t: number) {
  if (t < 12.5 || t > 21.2) return;
  desk.films.a = await film('tell', (t - 13.45) * 1.25); desk.films.b = t < 17.27 ? await film('card', t - 15.92) : t < 19.27 ? await film('missed', t - 17.3) : await film('album', t - 19.4);
}

const v3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], S = (t: number, a: number, b: number) => { const k = seg(t, a, b); return k * k * (3 - 2 * k); };
const see = (world: View['world'], eye: V3, to: V3, fov: number, more: Partial<View> = {}): View => ({ world, eye, to, fov, ...more });
/** A hand holds the camera, very quietly. */
const drift = (t: number, k: number): V3 => [k * Math.sin(t * 0.9), k * 0.7 * Math.sin(t * 1.3 + 1), 0], plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function look(n: number, t: number): Picture {
  if (t >= 100) return family(Math.floor(t));
  homeState.group = homeState.close = false; homeState.basil = t < 5; cityState.warm = 0;
  /* ---------- 0 to 5: two places ---------- */
  if (t < 2) {
    cityState.held = true; cityState.kabir = { yaw: 0.12, nod: 0.2, smile: 0.32, left: [-0.2, 0.33, 0.36], right: [0.13, 0.43, 0.3] };
    const k = 1 - (1 - seg(n, -0.25, 1.75)) ** 2.6, whip = seg(n, 1.74, 2.02) ** 2.4, to: V3 = [mix(0.35, 0.1, k) + whip * 9, 1.24, 0.1];
    return { views: [see(town, plus(v3([7.4, 4.6, 19], [0.95, 1.5, 4.5], k), drift(n, 0.02)), to, mix(37, 31, k), { focus: mix(19.5, 4.3, k), lens: 0.05 })], shutter: whip > 0 ? 1 : 0.5, fade: 0, dark: 0.35 };
  }
  if (t < 5) {
    homeState.maa = { yaw: 0.05, nod: 0.24, smile: 0.7, left: [-0.18, 0.13, 0.28], right: [0.16 + 0.05 * Math.sin(n * 3.6), 0.36, 0.36 + 0.05 * Math.cos(n * 3.6)] };
    homeState.papa = { yaw: -0.24, smile: 0.85, nod: -0.02, right: [0.05, mix(0.24, 0.58, S(n, 4.3, 4.65) * (1 - S(n, 4.8, 5.1))), 0.26] }; homeState.nani = { yaw: 0.1, nod: 0.25, smile: 0.6, left: [-0.12, 0.2, 0.3], right: [0.2, 0.16, 0.28] }; nani(false);
    if (t < 3.5) { const whip = (1 - seg(n, 1.98, 2.34)) ** 2.6, k = seg(n, 2, 3.6); return { views: [see(village, v3([-3.2, 2.9, 14.5], [-1.1, 1.8, 12.4], k), [mix(0.05, 0.1, k) - whip * 9, 2.1, 0], 32, { lens: 0.04 })], shutter: whip > 0.001 ? 1 : 0.5, dark: 0.45 }; }
    if (t < 4.25) { const k = seg(n, 3.5, 4.25); return { views: [see(village, v3([-0.15, 1.35, 5.3], [-0.5, 1.28, 4.9], k), [-1.82, 1.12, 2], 33, { focus: 3.45, lens: 0.06 })], dark: 0.5 }; }
    const k = seg(n, 4.25, 5); return { views: [see(village, v3([0.55, 1.45, 5.3], [0.8, 1.4, 5], k), [1.42, 1.18, 2.05], 31, { focus: 3.25, lens: 0.06 })], dark: 0.5 };
  }
  /* ---------- 5 to 9: what nobody hears ---------- */
  if (t < 9) {
    const second = t >= 7, join = both(seg(n, 5, 5.55)), leave = seg(n, 8.6, 9);
    cityState.held = false; cityState.buzz = second ? 0 : S(n, 5.75, 5.8) * (1 - S(n, 6.9, 7)) * (Math.sin(n * 9) > -0.2 ? 1 : 0);
    const type = Math.sin(n * 17) * 0.012; cityState.kabir = second ? { yaw: -0.05, nod: 0.24, tip: 0.04, smile: 0.12, left: [-0.33, 0.36 + type, 0.4], right: [-0.06, 0.36 - type, 0.4] } : { yaw: -0.1, nod: 0.18, smile: 0.12, left: [-0.33, 0.36 + type, 0.4], right: [-0.06, 0.36 - type, 0.4] };
    homeState.nani = second ? { yaw: -0.2, smile: 0.9 } : { yaw: -0.12, nod: 0.1, tip: 0.1, smile: mix(0.55, 0.15, S(n, 6.1, 6.8)), talk: n < 6.3 ? 0.6 : 0, left: [-0.14, 0.14, 0.3], right: [0.24, 0.72, 0.12] }; nani(!second);
    homeState.papa = { yaw: -0.5, nod: -0.06 + 0.05 * Math.sin(n * 5), smile: 1, talk: 1, left: [-0.32, 0.42 + 0.1 * Math.sin(n * 4.4), 0.24], right: [0.28, 0.4 + 0.1 * Math.sin(n * 4.4 + 1), 0.26] }; homeState.maa = { yaw: 0.5, nod: -0.02, smile: 1, left: [-0.18, 0.13, 0.28], right: [0.18, 0.3, 0.32] };
    const k = seg(n, second ? 7 : 5, second ? 9 : 7);
    const top = second ? see(town, v3([1.55, 1.3, 2.5], [1.42, 1.25, 2.35], k), [0.42, 0.98, 0.45], 46, { focus: 1.95, lens: 0.055, shift: -0.3 }) : see(town, v3([1.15, 1.6, 4.1], [1, 1.5, 3.8], k), [0.05, 1.08, 0.3], 42, { lens: 0.045, shift: -0.24 });
    const low = second ? see(village, v3([1.35, 1.7, 6.9], [1.25, 1.62, 6.5], k), [0.84, 1.12, 1.5], 42, { lens: 0.04, shift: 0.5 }) : see(village, v3([-0.35, 1.45, 3.5], [-0.2, 1.4, 3.3], k), [0.14, 1.14, 0.9], 42, { lens: 0.04, shift: 0.5 });
    return { views: [top, low], split: mix(1.02, 0.47, join) + leave ** 2 * 0.02, edge: 0.0012, tilt: 0.07, wave: 0.006, light: 0.9 * leave ** 3, dark: 0.45 };
  }
  /* ---------- 9 to 13: a postcard, and a name ---------- */
  if (t < 11.3) {
    const p = path(flightAt(n)), close = seg(n, 10.72, 11.3) ** 2.2, begin = 1 - out(seg(n, 9, 9.9));
    return { views: [see(sky, [p[0] * 0.55 + begin * 1.8, p[1] + 1.5 * (1 - close) + 0.05 + begin * 0.6, p[2] + mix(5.6, 0.78, close) + begin * 1.5], [p[0] * mix(0.6, 1, close), p[1] + mix(0.35, 0, close), p[2] - mix(1.4, 0, close)], 40, { roll: 0.06 * Math.sin(n * 1.7) * (1 - close), focus: mix(5.7, 0.9, close), lens: 0.016 })], light: 0.9 * (1 - seg(n, 9, 9.25)) ** 2 + 0.85 * seg(n, 11.15, 11.3) ** 2, dark: 0.25, bloom: 1.15 };
  }
  if (t < 13) { const k = seg(n, 11.3, 13); return { views: [see(desk, [0.5 - k * 0.5, 1.55, mix(7.6, 6.9, out(k))], [0, 1.45, 0], 32, { lens: 0.03, focus: 7 })], light: 0.8 * (1 - seg(n, 11.3, 11.55)) ** 2, bloom: 1.2 }; }
  /* ---------- 13 to 21: the app ---------- */
  if (t < 21) {
    const x = n < 15 ? 0 : stageX(n), near = S(n, 13.2, 14.9) * (1 - S(n, 14.95, 15.5)), push = S(n, 17.3, 18.6) * (1 - S(n, 18.95, 19.5)), wide = S(n, 19, 19.8) * (1 - S(n, 20.3, 21));
    const eye: V3 = [x + mix(-0.5, 0.25, seg(n, 13, 15)) + mix(0, 0.45, S(n, 15, 16)) - 0.45 * S(n, 17, 18) + 0.12 * Math.sin(n * 0.9), 1.5 + 0.25 * wide, 6.15 - near * 0.4 - push * 0.6 + wide * 0.5];
    return { views: [see(desk, eye, [x + (n < 15 ? 0.02 : 0), 1.56 - push * 0.02, 0], 32, { lens: 0.024, focus: eye[2] - 0.1, shift: 0.15 })], light: 0.6 * seg(n, 20.88, 21) ** 2, shutter: n > 15 && n < 16 ? 0.7 : 0.5, bloom: 0.8 };
  }
  /* ---------- 21 to 26: together ---------- */
  if (t < 26) {
    cityState.warm = S(n, 21, 23); cityState.held = true; cityState.buzz = 0;
    cityState.kabir = { yaw: mix(0.05, 0.16, S(n, 22.6, 23.2)), nod: mix(0.16, -0.03, S(n, 23.4, 24.4)), tip: 0.06, smile: mix(0.5, 1, S(n, 21.6, 22.4)), left: [-0.22, 0.33, 0.36], right: [0.2, 0.36, 0.33] };
    homeState.close = true; const laugh = 0.045 * Math.sin(n * 7); homeState.nani = { yaw: 0.02, nod: 0.12 + laugh * 0.5, smile: 1, talk: 0.7, left: [-0.16, 0.16, 0.28], right: [0.1, 0.36, 0.33] }; nani(false, true);
    homeState.papa = { yaw: -0.5, nod: 0.12 + laugh, tip: 0.1, smile: 1, talk: 0.8, left: [-0.24, 0.2, 0.27], right: [0.2, 0.3, 0.3] }; homeState.maa = { yaw: 0.45, nod: 0.12 + laugh, tip: -0.1, smile: 1, left: [-0.18, 0.13, 0.28], right: [0.16, 0.3, 0.32] };
    const join = both(seg(n, 23.1, 23.75)), pull = both(seg(n, 20.9, 22.5)), k = seg(n, 23.1, 26);
    const eye = v3([0.86, 1.02, 1.42], [1, 1.5, 3.95], pull), to = v3([0.715, 0.915, 0.62], [0.1, 1.13, 0.25], pull);
    const top = see(town, v3(eye, [0.75, 1.5, 4.5], S(n, 23, 26)), to, mix(28, 40, S(n, 22.9, 23.8)), { lens: mix(0.02, 0.045, pull), focus: mix(0.85, 3.9, pull), shift: -0.2 * join });
    const low = see(village, v3([0.2, 1.55, 5.5], [0.14, 1.5, 5], k), [0.12, 1.14, 0.9], 42, { lens: 0.04, shift: 0.46 });
    return { views: join > 0 ? [top, low] : [top], split: 0.5 * join, edge: mix(0.004, 0.13, S(n, 23.7, 25)), tilt: 0.05, wave: 0.01, warm: 0.5 * S(n, 22, 24), light: 0.6 * (1 - seg(n, 21, 21.18)) ** 2 + 0.95 * seg(n, 25.65, 26) ** 2, dark: 0.35 * (1 - S(n, 23, 23.6)) + 0.42 * S(n, 23, 23.6) };
  }
  /* ---------- 26 to 30: the name again ---------- */
  const k = out(seg(n, 26, 29.4)); return { views: [see(desk, [mix(0.6, 0, k), mix(1.2, 1.62, k), mix(6.4, 7.7, k)], [0, 1.72, 0], 34, { lens: 0.035, focus: mix(6, 7.4, k) })], light: 0.95 * (1 - seg(n, 26, 26.3)) ** 2, bloom: 1.1, dark: 0.1 };
}
/** What Nani holds: the family's picture, or the phone at her ear, or the phone in front of her. */
function nani(calls: boolean, shows = false) { homeProps.photo!.visible = !calls && !shows; homeProps.cell!.visible = calls || shows; if (calls) { homeProps.cell!.rotation.set(0, 0.75, 0.22); homeProps.cell!.position.set(-0.045, 0.045, 0.02); } else { homeProps.cell!.rotation.set(-0.4, Math.PI, 0); homeProps.cell!.position.set(-0.03, 0.07, 0.05); } }
/** The family's photos, for photos.mjs. */
function family(n: number): Picture {
  homeState.group = n === 100; homeState.papa = homeState.maa = homeState.nani = { smile: 1 }; if (n === 104) homeState.papa = { smile: 1, right: [0.26, 0.42, 0.28], yaw: 0.2 };
  const views: Record<number, View> = { 100: see(village, [0.6, 1.35, 6], [0.38, 1.08, 0.9], 38), 101: see(village, [-0.2, 1.5, 6], [-1.75, 0.9, 2], 42), 102: see(village, [2.6, 2.4, 6], [3.7, 3, -1], 42), 103: see(village, [-5, 2.4, 15], [0.6, 2, 0], 40), 104: see(village, [1, 1.3, 6.2], [1.55, 0.95, 2], 40) }; return { views: [views[n]!] };
}

/* ---------- words and light on top ---------- */
interface Say { from: number; to: number; y: number; size: number; rows: string[]; lit?: number[]; step?: number }
const SAY: Say[] = [
  { from: -0.22, to: 1.66, y: 372, size: 118, rows: ['YOU MOVED', 'TO THE CITY.'], lit: [1], step: 0.13 },
  { from: 2.2, to: 4.85, y: 352, size: 104, rows: ['BUT LIFE BACK', 'HOME NEVER', 'STOPPED.'], lit: [2], step: 0.13 },
  { from: 5.35, to: 6.8, y: 300, size: 108, rows: ['SO MANY LITTLE', 'MOMENTS...'], step: 0.14 }, { from: 7.05, to: 8.7, y: 300, size: 108, rows: ['YOU NEVER GOT', 'TO HEAR ABOUT.'], lit: [1], step: 0.13 },
  { from: 9.25, to: 10.85, y: 340, size: 104, rows: ['WHAT IF DISTANCE', 'DIDN’T MEAN', 'MISSING OUT?'], lit: [2], step: 0.11 },
  { from: 13.2, to: 16.75, y: 330, size: 116, rows: ['SHARE YOUR', 'MOMENTS.'], lit: [1], step: 0.12 }, { from: 17.15, to: 18.85, y: 330, size: 116, rows: ['DISCOVER WHAT', 'YOU MISSED.'], lit: [1], step: 0.11 }, { from: 19.12, to: 20.55, y: 330, size: 116, rows: ['KEEP EVERY', 'MEMORY ALIVE.'], lit: [1], step: 0.11 },
  { from: 21.6, to: 23.2, y: 340, size: 108, rows: ['EVEN WHEN', 'YOU’RE FAR AWAY...'], step: 0.14 }, { from: 23.45, to: 25.65, y: 262, size: 92, rows: ['YOU’RE STILL PART', 'OF EVERY LITTLE', 'MOMENT.'], lit: [2], step: 0.12 },
];
/** Each word comes up out of the dark, a little too large and out of focus, and settles. */
function say(g: G, t: number, { from, to, y, size, rows, lit = [], step = 0.12 }: Say, middle = W / 2, font = "900 {}px 'Red Hat Display Variable', sans-serif", track = -0.025, colour = '#fbf6ea') {
  if (t < from || t > to + 0.32) return; g.save(); let s = size; const set = () => { g.font = font.replace('{}', String(s)); g.letterSpacing = `${track * s}px`; }; set();
  const widest = Math.max(...rows.map((r) => g.measureText(r).width)); if (widest > 930) { s *= 930 / widest; set(); }
  let n = 0; const gone = seg(t, to, to + 0.3) ** 2; g.textBaseline = 'alphabetic';
  rows.forEach((row, i) => {
    const parts = row.split(' '), gap = g.measureText(' ').width, ws = parts.map((p) => g.measureText(p).width); let x = middle - (ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1)) / 2;
    parts.forEach((p, k) => {
      const u = seg(t, from + n * step, from + n * step + 0.5), e = out(u), a = clamp(u * 3) * (1 - gone); n++; if (a > 0.003) put(g, x + ws[k]! / 2, y + i * s * 1.03 + (1 - e) * s * 0.45 - gone * 46, () => {
        const q = (1 - e) * 14 + gone * 10; g.filter = q > 0.4 ? `blur(${q.toFixed(1)}px)` : 'none'; g.textAlign = 'center'; g.shadowColor = 'rgba(6,14,22,.62)'; g.shadowBlur = 34; g.shadowOffsetY = 5; g.fillStyle = lit.includes(i) ? '#ffdc85' : colour; g.fillText(p, 0, 0); g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillText(p, 0, 0);
      }, { scale: mix(1.18, 1, e), alpha: a }); x += ws[k]! + gap;
    });
  }); g.restore();
}
/** A voice as threads of light from one place to another. `reach` is how far it gets. */
function voice(g: G, a: [number, number], b: [number, number], t: number, reach: number, alpha: number, loud = 26, colour = '#ffdc85') {
  if (reach <= 0 || alpha <= 0) return; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l; g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  for (let k = 0; k < 5; k++) { g.strokeStyle = colour; g.shadowColor = colour; g.shadowBlur = k ? 0 : 22; g.globalAlpha = alpha * (k ? 0.36 : 0.95); g.lineWidth = k ? 2.4 : 5.5; g.beginPath(); for (let i = 0; i <= 70; i++) { const u = (i / 70) * reach, off = Math.sin(u * Math.PI) ** 0.7 * loud * Math.sin(u * 17 - t * 9 + k * 0.7) * (0.55 + 0.45 * Math.sin(u * 7 + k + t * 2)) * (1 + k * 0.22), x = a[0] + dx * u + nx * off, y = a[1] + dy * u + ny * off; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  g.restore();
}
/** A message as the phone would show it. */
function message(g: G, t: number, from: number, to: number, x: number, y: number, title: string, text: string, mark: 'call' | 'chat') {
  const e = spring(seg(t, from, from + 0.6)), o = seg(t, to, to + 0.25); if (e <= 0 || o >= 1) return; put(g, x, y - (1 - e) * 60, () => {
    box(g, -235, -58, 470, 116, 32, 'rgba(247,243,232,.96)', 40); box(g, -212, -36, 72, 72, 22, mark === 'call' ? '#b0434d' : '#2f6b52'); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round';
    if (mark === 'call') { g.beginPath(); g.arc(-176, 18, 25, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); line(g, [[-196, 3], [-199, 11]], '#fff', 13); line(g, [[-156, 3], [-153, 11]], '#fff', 13); line(g, [[-186, -22], [-176, -12], [-162, -26]], '#fff', 5); } else for (let i = 0; i < 3; i++) dot(g, -194 + i * 18, 0, 6, '#fff');
    g.fillStyle = '#1b2c3d'; g.textAlign = 'left'; g.font = `700 34px ${TEXT}`; g.fillText(title, -118, -6); g.fillStyle = '#5b6f80'; g.font = `500 28px ${TEXT}`; g.fillText(text, -118, 33);
  }, { scale: mix(0.7, 1, e), alpha: clamp(e * 2) * (1 - o), turn: 0.02 * Math.sin(t * 40) * (1 - seg(t, from, from + 0.8)) });
}
export function overlay(g: G, t: number) {
  if (t >= 100) return; g.save();
  const p = look(t, t), [top, low] = p.views as [View, View?];
  if (t >= 5 && t < 9 && low) {
    // The border between the two homes. Voices go up to it and end there.
    const y = (x: number) => H * (1 - (p.split! + (x / W - 0.5) * p.tilt! + Math.sin((x / W) * 7 + t * 1.6) * p.wave!)), k = seg(t, 5.1, 5.6); if (k > 0) { const pts = Array.from({ length: 41 }, (_, i): [number, number] => [(i * W) / 40, y((i * W) / 40)]); g.save(); g.shadowColor = '#ffdc85'; g.shadowBlur = 26; g.globalAlpha = k; line(g, pts, '#fbf0d2', 5); g.restore(); }
    const call = t < 7, a = spot(low, call ? [0.34, 1.3, 1.02] : [1.36, 1.3, 2.3]), b: [number, number] = [call ? 650 : 560, 0]; b[1] = y(b[0]) + 6; const from = call ? 5.55 : 7.2, r = out(seg(t, from, from + 0.7)), dies = seg(t, call ? 6.35 : 8.2, call ? 6.95 : 8.7);
    voice(g, a, b, t, r, 1 - dies, call ? 24 : 34); for (let i = 0; i < 46; i++) { const u = ((t - from - 0.35) * (0.9 + dice(i, 1) * 0.5) + dice(i, 2)) % 1; if (t < from + 0.4 + dice(i, 2) * 0.4) continue; g.globalAlpha = Math.sin(u * Math.PI) * 0.9 * (1 - dies * 0.6); dot(g, b[0] + (dice(i, 3) - 0.5) * 420 * u, b[1] + 6 + 130 * u * dice(i, 4), 1.5 + dice(i, 5) * 3.6, i % 3 ? '#ffdc85' : '#a6d8b9'); g.globalAlpha = 1; }
    message(g, t, 5.8, 6.8, 700, 860, 'Missed call', 'Maa, just now', 'call'); message(g, t, 7.35, 8.65, 420, 850, '12 new messages', 'Home', 'chat');
  }
  if (t > 13.45 && t < 15.1) { const a = spot(top, [-0.37, 1.02, 0.66]), b = spot(top, [-0.22, 1.86, 0.1]); voice(g, a, [b[0], b[1]], t, out(seg(t, 13.45, 13.95)), 0.95 * (1 - seg(t, 14.8, 15.1)), 15); }
  if (t > 23.6 && t < 26 && low) { const u = out(seg(t, 24, 25.1)), a = spot(low, [0.46, 1.02, 1.2]), b = spot(top, [0.2, 0.9, 0.4]); voice(g, a, b, t, u, 0.9 * (1 - seg(t, 25.6, 26)), 24); if (u > 0.9) { g.globalAlpha = seg(t, 24.7, 25.2) * (1 - seg(t, 25.6, 26)); for (let i = 0; i < 26; i++) { const q = (t * 0.55 + dice(i, 1)) % 1; g.globalAlpha = Math.sin(q * Math.PI) * 0.8 * seg(t, 24.7, 25.1); dot(g, mix(a[0], b[0], q) + (dice(i, 2) - 0.5) * 240, mix(a[1], b[1], q), 2 + dice(i, 3) * 3.5, i % 3 ? '#ffdc85' : '#a6d8b9'); } } g.globalAlpha = 1; }
  if (t > 11.3 && t < 13) { say(g, t, { from: 11.5, to: 12.62, y: 1085, size: 62, rows: ['MEET'] }, W / 2, "700 {}px 'Red Hat Display Variable', sans-serif", 0.32, '#cfe6d8'); say(g, t, { from: 11.62, to: 12.62, y: 1262, size: 190, rows: ['YAADIEN'] }, W / 2, undefined, 0.01); }
  SAY.forEach((s) => say(g, t, s));
  if (t >= 26) {
    say(g, t, { from: 26.35, to: LENGTH + 1, y: 1060, size: 196, rows: ['YAADIEN'] }, W / 2, undefined, 0.01);
    const small = "800 {}px 'Red Hat Display Variable', sans-serif"; say(g, t, { from: 26.75, to: 28.05, y: 1150, size: 56, rows: ['BECAUSE EVERY FAMILY STORY', 'DESERVES TO BE HEARD.'], step: 0.055 }, W / 2, small, 0.015, '#d9eee1'); say(g, t, { from: 28.35, to: LENGTH + 1, y: 1150, size: 56, rows: ['DISTANCE SEPARATES HOMES.', 'NOT MEMORIES.'], lit: [1], step: 0.075 }, W / 2, small, 0.015, '#d9eee1');
  }
  g.restore();
}

