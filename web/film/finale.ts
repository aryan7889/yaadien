/** The last part of the film: the small features as lit windows of one house, and four promises that are tested over the dark city. */
import { at, both, box, C, clamp, dice, dot, face, FACES, fill, glow, HAND, line, mix, out, plain, seg, spring, stars, TAU, TEXT, voice, wide, words, type G, type Name } from './kit.ts';
import { city, lock, photo } from './scenes.ts';
import { H, W } from './timing.ts';

const WALL = '#23394e', TRIM = '#47637a', GLASS = '#0e1b28', SHUT = '#2f6b52';
/** A window with two shutters. open: 0 is shut, 1 is wide open. light: how much lamp there is inside. The middle is at 0, 0. */
function pane(g: G, w: number, h: number, open: number, light: number, inside: () => void) {
  glow(g, 0, 0, w * 1.25, C.gold, 0.34 * light);
  box(g, -w / 2 - 20, -h / 2 - 20, w + 40, h + 40, 8, TRIM, 24);
  g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip();
  g.fillStyle = GLASS; g.fillRect(-w / 2, -h / 2, w, h);
  const lamp = g.createRadialGradient(0, -h * 0.1, 0, 0, 0, w * 0.75); lamp.addColorStop(0, '#fff3cf'); lamp.addColorStop(0.55, C.lit); lamp.addColorStop(1, '#d9b566');
  g.save(); g.globalAlpha *= light; g.fillStyle = lamp; g.fillRect(-w / 2, -h / 2, w, h); g.restore();
  inside(); g.restore();
  // The shutters turn on their outer edge, so they get narrow and then stand beside the window.
  const turn = Math.cos(open * 1.95), part = (w / 2) * turn, lift = Math.sin(Math.min(1, open) * 1.95) * h * 0.05;
  for (const s of [-1, 1]) {
    const x0 = (s * w) / 2, x1 = x0 - s * part;
    g.fillStyle = SHUT; g.beginPath(); g.moveTo(x0, -h / 2); g.lineTo(x1, -h / 2 - lift); g.lineTo(x1, h / 2 + lift); g.lineTo(x0, h / 2); g.fill();
    g.strokeStyle = '#1d4a38'; g.lineWidth = 6; for (let i = 1; i < 9; i++) { const y = -h / 2 + (h * i) / 9; g.beginPath(); g.moveTo(mix(x0, x1, 0.14), y); g.lineTo(mix(x0, x1, 0.86), y); g.stroke(); }
  }
  box(g, -w / 2 - 40, h / 2 + 18, w + 80, 20, 5, TRIM);
}
function envelope(g: G, x: number, y: number, s: number, turn: number) { at(g, x, y, () => { box(g, -46, -31, 92, 62, 6, C.paper, 14); line(g, [[-44, -28], [0, 7], [44, -28]], C.leaf, 5); }, { scale: s, turn }); }
function lantern(g: G, x: number, y: number, s: number, light = 1) { glow(g, x, y, 190 * s, C.gold, 0.75 * light); at(g, x, y, () => { g.fillStyle = C.lit; g.beginPath(); g.roundRect(-24, -33, 48, 66, [22, 22, 10, 10]); g.fill(); box(g, -11, 33, 22, 6, 3, '#8a6a2a'); }, { scale: s }); }
const hands = '#1b2c3d';

/** Eight small features. Each paints its own little scene; u is seconds since its window opened. */
const ROOMS: { name: string; about: string; col: number; row: number; on: number; paint(g: G, u: number, time: number): void }[] = [
  { name: 'Private links', about: 'and your own password', col: 0, row: 0, on: 0.45, paint(g, u) {
    const open = both(seg(u, 1.05, 1.6));
    box(g, -112, -170, 224, 400, 10, '#17513b'); g.save(); g.beginPath(); g.rect(-100, -158, 200, 400); g.clip(); g.fillStyle = '#fff7de'; g.fillRect(-100, -158, 200, 400); face(g, 'Nani', 0, 40 - 8 * Math.abs(Math.sin(u * 3)) * open, 78, C.leaf); g.restore();
    const w = 200 * (1 - open * 0.86); g.fillStyle = C.green; g.beginPath(); g.moveTo(-100, -158); g.lineTo(-100 + w, -158 - open * 22); g.lineTo(-100 + w, 242 + open * 22); g.lineTo(-100, 242); g.fill();
    if (open < 0.5) lock(g, -100 + w - 50, 34, 1.7, C.mint);
    for (let i = 0; i < 4; i++) { const k = spring(seg(u, 0.3 + i * 0.16, 0.8 + i * 0.16)); at(g, 160 + i * 35, -20, () => { dot(g, 0, 0, 13, '#ffffffa0'); dot(g, 0, 0, 12 * k, hands); }); }
    box(g, 140, 14, 146, 8, 4, hands);
  } },
  { name: 'Nothing is lost', about: 'an unsaved story stays on your phone', col: 1, row: 0, on: 1.3, paint(g, u) {
    const f = seg(u, 0.35, 0.75), y = -40 + 90 * f * f - (f === 1 ? 60 * Math.abs(Math.sin(seg(u, 0.75, 1.2) * Math.PI)) * (1 - seg(u, 0.75, 1.2)) : 0), dark = seg(u, 0.72, 0.78) * (1 - seg(u, 1.35, 1.45)), back = seg(u, 1.4, 1.9);
    g.fillStyle = '#7d5a32'; g.fillRect(-330, 190, 660, 60);
    at(g, 0, y, () => {
      box(g, -92, -150, 184, 300, 30, hands, 22); box(g, -80, -138, 160, 276, 22, dark > 0.5 ? '#05090e' : '#21425a');
      if (dark < 0.5) { voice(g, -66, -10, 134, 100, C.mint, { seed: 4, gap: 10, live: u < 0.4 || back === 1 ? u : -1 }); plain(g, '0:34', 0, 84, 200, { size: 34, weight: 700, align: 'center', font: TEXT, colour: C.ivory }); }
    }, { turn: mix(0.05, -0.16, f) * (1 - back * 0.8) });
    if (back > 0) { glow(g, 0, y, 300, C.leaf, 0.7 * (1 - back)); at(g, 78, y - 128, () => { dot(g, 0, 0, 34, C.leaf); line(g, [[-14, 1], [-3, 12], [16, -11]], '#fff', 8); }, { scale: spring(back) }); }
  } },
  { name: 'Pause any time', about: 'it stays one recording', col: 2, row: 0, on: 2.9, paint(g, u, time) {
    const c = u % 4, still = c > 0.9 && c < 2.1, run = (Math.floor(u / 4) * 2.8 + (c < 0.9 ? c : c < 2.1 ? 0.9 : c - 1.2)) * 210;
    for (let i = -1; i < 38; i++) { const n = i + Math.floor(run / 18), x = -330 + i * 18 - (run % 18), h = 20 + 130 * Math.abs(Math.sin(n * 0.9) * Math.sin(n * 0.23 + 1)) * (0.6 + 0.4 * dice(n, 2)); g.fillStyle = still ? '#5d7383' : C.green; g.beginPath(); g.roundRect(x, -60 - h / 2, 9, h, 5); g.fill(); }
    const s = 1 + 0.12 * Math.max(0, 1 - Math.abs(c - 0.95) * 6) + 0.12 * Math.max(0, 1 - Math.abs(c - 2.1) * 6);
    at(g, -70, 128, () => { dot(g, 0, 0, 58, hands); if (still) { g.fillStyle = C.mint; g.beginPath(); g.moveTo(-15, -24); g.lineTo(26, 0); g.lineTo(-15, 24); g.fill(); } else { box(g, -21, -24, 15, 48, 4, C.mint); box(g, 6, -24, 15, 48, 4, C.mint); } }, { scale: s });
    at(g, 120, 128, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(40, 4, 20, -1.3, 1.3); g.stroke(); box(g, -40, -36, 80, 82, 14, '#fff'); box(g, -32, -28, 64, 12, 5, '#8b5a33'); for (let i = 0; i < 3; i++) { const p = (time * 0.6 + i / 3) % 1; g.globalAlpha = (still ? 0.8 : 0.25) * Math.sin(p * Math.PI); line(g, Array.from({ length: 7 }, (_, k): [number, number] => [-20 + i * 20 + Math.sin(k + time * 3) * 5, -44 - p * 40 - k * 6]), '#7a6a50', 5); g.globalAlpha = 1; } });
  } },
  { name: 'Speak your language', about: '23 to choose from', col: 3, row: 0, on: 3.7, paint(g, u) {
    face(g, 'Papa', -190, 110, 92, C.sky);
    ['अ', 'আ', 'ਅ', 'અ', 'அ', 'అ', 'ಅ', 'A'].forEach((c, i) => {
      const k = u - 0.2 - i * 0.17, p = clamp(k / 0.9), a = i * 0.8 + 0.15, ex = [-40, 90, 215, 20, 150, 240, 60, 190][i]!, ey = [-130, -150, -120, -15, -30, 10, 110, 125][i]!, e = out(p);
      at(g, mix(-110, ex, e) + Math.sin(u * 1.6 + a * 3) * 9, mix(110, ey, e) - Math.sin(p * Math.PI) * 60 + Math.cos(u * 1.3 + a) * 9, () => { dot(g, 0, 0, 46, [C.green, C.steel, '#fff', C.leaf][i % 4]!); plain(g, c, 0, 19, 200, { size: 52, align: 'center', colour: i % 4 === 2 ? C.ink : i % 4 === 3 ? '#0d2419' : C.ivory, track: 0 }); }, { scale: spring(p) });
    });
  } },
  { name: 'Any number of people', about: 'two, or the whole family', col: 3, row: 1, on: 5.3, paint(g, u) {
    ([['Rohan', -205, -40, 0.75], ['Ananya', 200, -50, 0.9], ['Papa', -80, -95, 1.05], ['Maa', 82, -100, 1.2], ['Nani', -115, 92, 0.1], ['Kabir', 110, 96, 0.3], ['Meera', 0, 40, 1.35]] as [Name, number, number, number][]).forEach(([n, x, y, from], i) => {
      const k = spring(seg(u, from, from + 0.8)); at(g, x, y + (1 - k) * 260 - 8 * Math.abs(Math.sin(u * 2.4 + i)), () => face(g, n, 0, 0, 78, FACES[n].voice), { scale: 0.5 + 0.5 * k, turn: Math.sin(u * 2 + i) * 0.05 });
    });
  } },
  { name: 'Take a line back', about: 'or delete your story', col: 2, row: 1, on: 6.1, paint(g, u) {
    const way = (p: number): [number, number] => [-70 + 300 * Math.sin(p * Math.PI), 70 - 190 * Math.sin(p * TAU) * (p < 0.5 ? 1 : 0.4)], p = both(seg((u - 0.2) % 3.4, 0, 2));
    for (let i = 1; i < 26; i++) { const q = p - i * 0.022; if (q > 0 && p < 1) { const [x, y] = way(q); g.globalAlpha = 0.6 * (1 - i / 26); dot(g, x, y, 6, C.green); g.globalAlpha = 1; } }
    face(g, 'Maa', -215, 105, 92, C.gold); const [x, y] = way(p); envelope(g, x, y, 1.35, Math.sin(p * TAU) * -0.5);
  } },
  { name: 'Share your card', about: 'only if you want to', col: 1, row: 1, on: 7.7, paint(g, u) {
    const on = both(seg(u, 0.55, 0.8)), go = both(seg(u, 0.85, 1.5));
    face(g, 'Kabir', -222, 40, 72, C.cobalt); face(g, 'Ananya', 222, 40, 72, go > 0.9 ? C.leaf : '#a99a72');
    line(g, Array.from({ length: 30 }, (_, i): [number, number] => [-130 + i * 9, 30 - Math.sin((i / 29) * Math.PI) * 90]), C.green, 7, go);
    for (const x of [-76, mix(-76, 80, go)]) at(g, x, 20 - Math.sin(((x + 76) / 156) * Math.PI) * 90, () => { box(g, -68, -48, 136, 96, 6, C.paper, 18); photo(g, 1, -60, -40, 120, 62); }, { turn: -0.06 + go * 0.12 });
    box(g, -62, 146, 124, 60, 30, on > 0.5 ? C.leaf : '#8d8468'); dot(g, mix(-32, 32, on), 176, 24, '#fff');
  } },
  { name: 'Any memory', about: 'a trip, a joke, a goodbye', col: 0, row: 1, on: 8.5, paint(g, u) {
    line(g, Array.from({ length: 21 }, (_, i): [number, number] => [-320 + i * 32, -170 + Math.sin((i / 20) * Math.PI) * 34]), '#7a5f30', 5);
    [-198, 0, 198].forEach((x, i) => at(g, x, -146 + (i === 1 ? 10 : 0), () => {
      box(g, -90, 0, 180, 230, 6, C.paper, 20); g.save(); g.beginPath(); g.rect(-78, 12, 156, 168); g.clip();
      if (i === 0) photo(g, 2, -78 - ((u * 14) % 40), 12, 210, 168);
      if (i === 1) { g.fillStyle = C.mint; g.fillRect(-78, 12, 156, 168); face(g, 'Rohan', 0, 108 - 9 * Math.abs(Math.sin(u * 7)), 52); ['ha', 'ha'].forEach((h, n) => plain(g, h, n ? 28 : -66, 48 + 8 * Math.sin(u * 7 + n * 2), 90, { size: 32, font: HAND, colour: C.ink })); }
      if (i === 2) { const s = g.createLinearGradient(0, 12, 0, 180); s.addColorStop(0, C.night); s.addColorStop(1, C.steel); g.fillStyle = s; g.fillRect(-78, 12, 156, 168); const p = (u * 0.28) % 1; lantern(g, Math.sin(u) * 14, 170 - p * 150, 0.55 * (1 - p * 0.5), 0.8); }
      g.restore(); box(g, -9, -14, 18, 38, 4, '#a97f45');
    }, { turn: Math.sin(u * 1.7 + i * 1.3) * 0.05, scale: spring(seg(u, 0.1 + i * 0.15, 0.9 + i * 0.15)) }));
  } },
];
const COL = 830, ROW = 800;

export function small(g: G, t: number, time: number) {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, C.deep); sky.addColorStop(1, C.blue); fill(g, sky); stars(g, time, 130, 0.7);
  // The camera: along the upper floor, down, back along the lower one, and then away until the whole house is seen.
  let x = COL * 0.5, y = 60, see = 1720;
  const moves: [number, number, number, number, number][] = [[2.05, 0.95, COL * 2.5, 60, 1720], [4.45, 0.95, COL * 2.5, ROW + 95, 1720], [6.85, 0.95, COL * 0.5, ROW + 95, 1720], [10.1, 1.7, COL * 1.5, 235, 4050]];
  for (const [from, takes, a, b, c] of moves) { const k = both(seg(t, from, from + takes)); x = mix(x, a, k); y = mix(y, b, k); see = mix(see, c, k); }
  const away = seg(t, 10.1, 11.8); see *= 1 - 0.035 * seg(t, 11.8, 14.8) + 0.02 * Math.cos(t * 0.8) * (1 - away); x += Math.sin(t * 0.9) * 14;
  const z = W / see, far = (a: number, depth: number) => W / 2 + (a - x) * z * depth;
  // The city behind the house.
  for (let i = 0; i < 26; i++) { const w = 190 + dice(i, 1) * 150, h = 700 + dice(i, 2) * 900, px = far(-2600 + i * 320, 0.8), py = H / 2 + (1900 - h - y) * z; box(g, px, py, w * z, 2400 * z, 0, i % 2 ? '#13263a' : '#172d43'); for (let k = 0; k < 30; k++) if (dice(i * 31 + k, 3) > 0.5) { g.fillStyle = '#ffdf9466'; g.fillRect(px + (22 + (k % 4) * 52) * z, py + (36 + Math.floor(k / 4) * 84) * z, 20 * z, 30 * z); } }
  g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-x, -y);
  const left = -540, wide2 = COL * 3 + 1080, wall = g.createLinearGradient(0, -420, 0, ROW + 700); wall.addColorStop(0, '#1c3145'); wall.addColorStop(1, WALL);
  g.fillStyle = wall; g.fillRect(left, -390, wide2, 3000);
  for (let i = 0; i * 120 < wide2 - 60; i++) box(g, left + 10 + i * 120, -450, 70, 70, 0, WALL);
  for (const [a, h] of [[-470, 24], [-396, 26], [ROW - 372, 26], [ROW * 2 - 372, 26]] as const) box(g, left - 24, a, wide2 + 48, h, 0, TRIM);
  // Little lamps on the roof and on strings, lit from the first window to the last.
  const lit = seg(t, 0.3, 10.5);
  for (let i = 0; i < 24; i++) { const lx = left + 80 + i * 152, k = seg(lit, i / 26, i / 26 + 0.05); glow(g, lx, -494, 80, C.gold, 0.6 * k * (0.85 + 0.15 * Math.sin(time * 8 + i * 2))); g.fillStyle = TRIM; g.beginPath(); g.ellipse(lx, -474, 22, 9, 0, 0, TAU); g.fill(); if (k > 0) { g.fillStyle = C.flame; g.beginPath(); g.ellipse(lx, -496, 8 * k, 18 * k, 0, 0, TAU); g.fill(); } }
  for (const r of [0, 1]) for (let i = 0; i < 74; i++) { const px = left + 24 + i * 48, py = r * ROW - 350 + 34 * Math.abs(Math.sin(i * 0.36)); g.globalAlpha = 0.45 + 0.45 * Math.sin(time * 2.4 + i * 1.7); dot(g, px, py, 7, i % 3 ? C.lit : C.leaf); g.globalAlpha = 1; }
  for (const r of ROOMS) {
    const u = t - r.on, open = spring(seg(u, -0.1, 0.75)), light = out(seg(u, 0, 0.5));
    at(g, r.col * COL, r.row * ROW, () => {
      pane(g, 600, 430, open, light, () => { if (u > 0) { g.save(); g.globalAlpha = light; r.paint(g, u, time); g.restore(); } });
      const burst = 1 - out(seg(u, 0, 0.8)); if (u > 0) glow(g, 0, 0, 760, C.lit, 0.7 * burst);
    });
    const big = 1 + 0.3 * both(away);
    words(g, r.name, r.col * COL, 330 + r.row * ROW + 14 * both(away), u, { size: 62 * big, align: 'center', from: 0.15, step: 0.04 }); words(g, r.about, r.col * COL, 384 + r.row * ROW + 30 * both(away), u, { size: 35 * big, weight: 500, font: TEXT, colour: C.mint, align: 'center', from: 0.3, step: 0.02 });
  }
  g.restore();
  words(g, 'And all the small things.', W / 2, 142, t, { size: 104, align: 'center', from: 11.45 });
}

/* ---------- four promises ---------- */
/** A real voice: threads of warm light that never repeat. */
export function thread(g: G, x0: number, x1: number, y: number, time: number, loud: number, colour: string) {
  if (x1 <= x0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.strokeStyle = colour;
  for (let k = 0; k < 7; k++) { g.globalAlpha = k ? 0.34 : 1; g.lineWidth = k ? 3 : 6; g.beginPath(); for (let x = x0; x <= x1; x += 8) { const u = (x - x0) / 1500, a = Math.min(1, (x - x0) / 220) * (0.3 + 0.7 * Math.abs(Math.sin(u * 9 + time * 0.7) * Math.sin(u * 23 - time))), v = y + Math.sin(u * 62 - time * 5 + k * 0.5) * a * loud * (1 - k * 0.1); if (x === x0) g.moveTo(x, v); else g.lineTo(x, v); } g.stroke(); }
  g.restore();
}
const stages: ((g: G, u: number, time: number) => void)[] = [
  // A machine voice comes from the right, meets the real one and breaks.
  (g, u, time) => {
    const hit = 1.5, front = mix(W + 80, 1010, both(seg(u, 0.35, hit)) ** 0.9), after = u - hit;
    thread(g, 340, after < 0 ? mix(340, 985, out(seg(u, 0.05, 1))) : mix(985, W + 60, out(seg(after, 0, 0.8))), 330, time, after < 0 ? 95 : 95 + 90 * Math.exp(-after * 2.4), C.lit);
    glow(g, 260, 330, 330, C.gold, 0.4); at(g, 260, 330, () => face(g, 'Nani', 0, 0, 98, C.lit), { scale: spring(seg(u, 0, 0.7)) });
    for (let i = 0; i < 22; i++) { const tall = 2 + (i * 3) % 7; for (let j = -tall; j <= tall; j++) {
      const n = i * 20 + j + 9; let x = front + i * 44, y = 330 + j * 30, turn = 0, a = 1;
      if (after > 0) { const d = Math.max(0, after - i * 0.018), k = 1 - Math.exp(-d * 3); x += (120 + dice(n, 1) * 620) * k; y += (dice(n, 2) - 0.62) * 560 * k + 900 * d * d; turn = (dice(n, 3) - 0.5) * 11 * d; a = 1 - seg(d, 0.75, 1.5); }
      if (a > 0 && x < W + 60) at(g, x, y, () => { g.fillStyle = j % 2 ? '#7d93a6' : '#9db2c2'; g.fillRect(-15, -12, 30, 24); }, { turn, alpha: a });
    } }
    if (after > 0) { glow(g, 1000, 330, 900, C.lit, 0.95 * (1 - out(seg(after, 0, 0.7)))); g.strokeStyle = C.lit; g.lineWidth = 9 * (1 - seg(after, 0, 0.7)); if (after < 0.7) { g.beginPath(); g.arc(1000, 330, 40 + 640 * out(after / 0.7), 0, TAU); g.stroke(); } }
  },
  // Somebody tries to swap one word. The spoken one comes back.
  (g, u, time) => {
    const size = 92, say = ['You', 'always', 'make', 'me', 'laugh.'], o = { size, weight: 400, font: HAND, track: 0 }, gap = 30, ws = say.map((w) => wide(g, w, o)), total = ws.reduce((a, b) => a + b, 0) + gap * 4, ax = ws[0]! + gap, aw = ws[1]!, back = seg(u, 1.95, 2.25);
    at(g, W / 2, 330 + (1 - spring(seg(u, 0, 0.8))) * -500, () => {
      glow(g, 0, 0, 900, C.gold, 0.25 + 0.4 * Math.sin(back * Math.PI)); box(g, -total / 2 - 90, -150, total + 180, 300, 10, C.paper, 50); for (let i = 0; i < 4; i++) line(g, [[-total / 2 - 90, -78 + i * 62], [total / 2 + 90, -78 + i * 62]], '#9cc3b8', 2); line(g, [[-total / 2 - 40, -150], [-total / 2 - 40, 150]], C.leaf, 3);
      const shine = both(seg(u, 2.15, 2.75)); if (shine > 0) box(g, -total / 2 - 8, -34, (total + 16) * shine, 92, 10, '#ffdf9499');
      let x = -total / 2; const shown = -total / 2 + total * seg(u, 0.35, 0.95);
      say.forEach((w, i) => { const n = i === 1 ? seg(u, 1.35, 1.5) * (1 - back) : 0; g.save(); g.beginPath(); g.rect(-total / 2 - 20, -200, shown + total / 2 + 24, 400); g.clip(); plain(g, w, x, 34, 2000, { ...o, colour: n ? `rgba(27,44,61,${1 - 0.72 * n})` : C.ink }); g.restore(); x += ws[i]! + gap; });
      const x0 = -total / 2 + ax, cut = seg(u, 1.05, 1.35) * (1 - back); if (cut > 0) line(g, [[x0 - 8, 6], [x0 + aw + 8, 0]], '#6f8596', 12, cut);
      const typed = 'sometimes'.slice(0, Math.floor(seg(u, 1.4, 1.75) * 9)), fall = Math.max(0, u - 2); if (typed && fall < 1) at(g, x0 + aw / 2 + fall * 90, -84 + 1500 * fall * fall, () => { box(g, -150, -40, 300, 62, 6, '#c9d6df'); plain(g, typed, 0, 8, 400, { size: 46, weight: 600, font: 'Consolas, monospace', align: 'center', colour: '#41586a', track: 0 }); }, { turn: -0.04 + fall * 2.4 });
    }, { turn: -0.025 + Math.sin(time * 1.1) * 0.008 + 0.03 * Math.sin(back * 20) * (1 - back) });
  },
  // A line does not know where to go. It turns back and waits in the speaker's light.
  (g, u, time) => {
    const who: [Name, number, number][] = [['Meera', 520, 270], ['Kabir', 960, 210], ['Rohan', 1400, 270]], home = [1480, 740] as const, stops: [number, readonly [number, number]][] = [[0.35, home], [0.85, [560, 440]], [1.3, [1010, 400]], [1.7, [1340, 450]], [2.35, home]];
    const n = Math.max(0, stops.findLastIndex(([s]) => u >= s)), [a, p] = stops[n]!, [b, q] = stops[Math.min(n + 1, stops.length - 1)]!, k = b > a ? both(seg(u, a, b)) : 1, safe = seg(u, 2.2, 2.7);
    who.forEach(([name, x, y], i) => { const near = 1 - safe; at(g, x, y, () => { face(g, name, 0, 0, 92, '#5d7383'); }, { scale: spring(seg(u, i * 0.1, 0.7 + i * 0.1)), alpha: 1 - 0.55 * safe }); at(g, x + 92, y - 82 + Math.sin(time * 5 + i * 2) * 9, () => { dot(g, 0, 0, 40, C.steel); plain(g, '?', 0, 21, 90, { size: 60, align: 'center', colour: C.lit }); }, { scale: spring(seg(u, 0.4 + i * 0.12, 1 + i * 0.12)) * near, turn: Math.sin(time * 4 + i) * 0.2 }); });
    glow(g, home[0], home[1] + 70, 420, C.leaf, 0.55 * safe); at(g, home[0] + 170, home[1] + 90, () => face(g, 'Maa', 0, 0, 104, C.gold), { scale: spring(seg(u, 0, 0.7)) });
    const x = mix(p[0], q[0], k) + Math.sin(u * 17) * 12 * (1 - safe), y = mix(p[1], q[1], k) - Math.sin(k * Math.PI) * 50 * (n < 4 ? 1 : 0) + Math.sin(time * 2) * 6;
    lantern(g, x, y, 1.35, 1 - 0.25 * (1 - safe) * Math.abs(Math.sin(u * 19)));
    if (safe > 0) { g.strokeStyle = C.mint; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(home[0], home[1], 92, -TAU / 4, -TAU / 4 + TAU * out(safe)); g.stroke(); }
  },
  // The line passes three windows, which shut. Only the right one opens.
  (g, u) => {
    const names: Name[] = ['Rohan', 'Papa', 'Ananya', 'Kabir'], xs = [330, 750, 1170, 1590], p = seg(u, 0.3, 1.75), x = mix(-120, 1590, p), y = 340 - Math.sin(p * Math.PI * 4) * 60;
    names.forEach((n, i) => {
      const right = i === 3, meets = 0.45 + i * 0.36, open = right ? spring(seg(u, 1.55, 2.4)) : 0.85 * (1 - out(seg(u, meets, meets + 0.22))), light = right ? out(seg(u, 1.65, 2.1)) : 0;
      at(g, xs[i]!, 335 + (1 - spring(seg(u, i * 0.07, 0.7 + i * 0.07))) * -520, () => { pane(g, 270, 320, open, light, () => { if (!right) { g.fillStyle = '#1d3246'; g.fillRect(-135, -160, 270, 320); } g.save(); g.globalAlpha = right ? light : 0.75; face(g, n, 0, 40, 88, right ? C.leaf : undefined); g.restore(); }); if (!right) at(g, 0, 0, () => lock(g, 0, 0, 2.3, C.ivory), { scale: spring(seg(u, meets + 0.12, meets + 0.7)) }); });
    });
    if (u > 0.3 && u < 1.95) { for (let i = 1; i < 26; i++) { const q = p - i * 0.012; if (q > 0) { g.globalAlpha = 0.5 * (1 - i / 26); dot(g, mix(-120, 1590, q), 340 - Math.sin(q * Math.PI * 4) * 60, 9 - i * 0.28, C.lit); } } g.globalAlpha = 1; lantern(g, x, y, 1.2 * (1 - 0.8 * seg(u, 1.65, 1.95))); }
    const joy = seg(u, 1.7, 2.6); if (joy > 0 && joy < 1) for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, r = 170 + 230 * out(joy); g.globalAlpha = 1 - joy; dot(g, 1590 + Math.cos(a) * r, 335 + Math.sin(a) * r, 9, i % 2 ? C.lit : C.leaf); g.globalAlpha = 1; }
  },
];
const PROMISES = [['an AI voice.', 'Every play button plays the real recording.'], ['a changed word.', 'On a board, lines stay exactly as spoken.'], ['a wild guess.', 'If the app is not sure, it holds back.'], ['the wrong ears.', 'The server checks who may hear every line.']] as const;

export function nevers(g: G, t: number, time: number) {
  city(g, mix(15.92, 16.1, t / 14.4), time);
  const last = 1 - seg(t, 13.9, 14.4); g.fillStyle = C.deep; g.globalAlpha = 0.34 * last; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  const s = g.createLinearGradient(0, H, 0, 420); s.addColorStop(0, 'rgba(10,18,28,.95)'); s.addColorStop(1, 'rgba(10,18,28,0)'); g.globalAlpha = last; g.fillStyle = s; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  stages.forEach((paint, i) => { const u = t - i * 3.6, come = out(seg(u, -0.05, 0.4)), go = seg(u, 3.3, 3.65) ** 2; if (u < -0.05 || go >= 1) return; g.save(); g.globalAlpha = come * (1 - go); g.translate(0, -go * 260); paint(g, Math.max(0, u), time); g.restore(); });
  words(g, 'Never', 110, 850, t, { size: 220, from: 0.1, to: 13.7, track: -0.045 });
  PROMISES.forEach(([big, under], i) => { const u = t - i * 3.6; words(g, big, 732, 850, u, { size: 118, colour: C.lit, from: i ? 0.12 : 0.35, to: 3.15, track: -0.035 }); words(g, under, 118, 960, u, { size: 48, weight: 500, font: TEXT, colour: C.mint, from: 0.6, to: 3.15, step: 0.03 }); });
}
