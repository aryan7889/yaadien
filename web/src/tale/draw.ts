/** The drawn world of the scroll story: one house in the city on Diwali night, its people, and their voices as ribbons of light.
 *  Everything follows from the scroll position, so scrolling back plays it in reverse. Units: the ground is y = 0 and up is negative. */
import { cameraAt, mix, ramp, type Camera } from './timeline.ts';

/** Colours come from tokens.css (".tale"). */
const NAMES = ['sky-1', 'sky-2', 'sky-3', 'star', 'far', 'mid', 'near', 'wall', 'wall-2', 'trim', 'glass', 'lit', 'glow', 'flame', 'door', 'metal', 'ground', 'paper', 'leaf', 'skin', 'skin-2', 'hair', 'grey', 'nani', 'papa', 'meera', 'kabir', 'nana', 'cloth'] as const;
type Ink = Record<(typeof NAMES)[number], string>;
export function readInk(el: Element) {
  const css = getComputedStyle(el);
  return Object.fromEntries(NAMES.map((n) => [n, css.getPropertyValue(`--t-${n}`).trim()])) as Ink;
}

type G = CanvasRenderingContext2D;
const dice = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const TAU = Math.PI * 2;
/** Shapes and lights are made once and used in every frame, because making them is the slow part. */
const shapes = new Map<string, Path2D>(), lights = new Map<string, HTMLCanvasElement>();
const shape = (d: string) => { let p = shapes.get(d); if (!p) shapes.set(d, p = new Path2D(d)); return p; };
function lightOf(colour: string) {
  let c = lights.get(colour);
  if (!c) {
    lights.set(colour, c = document.createElement('canvas'));
    c.width = c.height = 128;
    const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, colour); r.addColorStop(1, 'transparent');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }
  return c;
}

interface Block { x: number; w: number; h: number; seed: number }
const row = (n: number, gap: number, w: number, low: number, high: number, seed: number): Block[] =>
  Array.from({ length: n }, (_, i) => ({ x: (i - n / 2) * gap, w: w * (0.8 + dice(i, seed) * 0.45), h: low + dice(i, seed + 1) * (high - low), seed: seed + i * 13 }));
const FAR = row(64, 120, 122, 480, 1080, 3), MID = row(44, 210, 190, 420, 900, 7);
const NEAR: Block[] = [-2550, -2080, -1640, -1190, -735, 890, 1330, 1790, 2230, 2700].map((x, i) => ({ x, w: 390, h: [820, 610, 900, 700, 860, 780, 640, 930, 700, 850][i]!, seed: 90 + i * 17 }));

/** Where the cards of the board scene land: a building and a window in it. */
const COLS = 4, FLOOR = 122;
const paneAt = (b: Block, c: number, f: number) => ({ x: b.x - b.w / 2 + 46 + c * 82, y: -b.h + 50 + f * FLOOR });
const DOORS = [[4, 1, 2], [5, 2, 1], [3, 2, 3], [6, 0, 2], [2, 3, 1], [7, 1, 4]].map(([b, c, f]) => ({ b: b!, c: c!, f: f! }));

const HUB = { x: 0, y: -2300 };
/** Each voice starts where its speaker is, and sets off when that person starts to tell. */
const VOICES = [
  { ink: 'nani', x: 14, y: -140, from: 2.75, side: -620 },
  { ink: 'papa', x: 486, y: -548, from: 4.25, side: 640 },
  { ink: 'meera', x: -140, y: -1325, from: 5.75, side: -300 },
  { ink: 'kabir', x: 246, y: -588, from: 7.25, side: 320 },
  { ink: 'nana', x: 282, y: -222, from: 11.05, side: 60 },
] as const;

export interface Frame { W: number; H: number; s: number; time: number; ink: Ink }

export function draw(g: G, { W, H, s, time, ink }: Frame) {
  const tall = W < 760 || W < H * 0.9, cam = cameraAt(s, tall), home = cameraAt(0, tall);
  const off = ramp(s, 0.5, 1.35), on = ramp(s, 16.4, 17.4);
  /** The power goes from left to right, and comes back outwards from the house. */
  const power = (x: number) => { const o = Math.min(1, Math.max(0, x / 5200 + 0.5)); return Math.max(1 - ramp(off * 1.5, o, o + 0.14), ramp(on * 1.4, Math.abs(o - 0.5) * 2, Math.abs(o - 0.5) * 2 + 0.2)); };
  const dark = off * (1 - on);

  const place = (c: Camera) => { const k = H / c.v; return { k, x: W * c.ax - c.x * k, y: H * c.ay - c.y * k }; };
  const a = place(home), b = place(cam);
  /** Things far away move and grow less. depth 1 is the house itself. */
  const layer = (depth: number) => ({ k: a.k * (b.k / a.k) ** depth, x: mix(a.x, b.x, depth), y: mix(a.y, b.y, depth) });

  g.setTransform(1, 0, 0, 1, 0, 0);
  const dpr = g.canvas.width / W, enter = (l: { k: number; x: number; y: number }) => g.setTransform(l.k * dpr, 0, 0, l.k * dpr, l.x * dpr, l.y * dpr);
  g.scale(dpr, dpr);

  // ---------- sky ----------
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, ink['sky-1']); sky.addColorStop(0.55, ink['sky-2']); sky.addColorStop(1, ink['sky-3']);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.fillStyle = ink['sky-1']; g.globalAlpha = dark * 0.45; g.fillRect(0, 0, W, H);
  const drift = (b.y - a.y) * 0.14, many = Math.min(420, (W * H) / 2600);
  g.fillStyle = ink.star;
  for (let i = 0; i < many; i++) {
    const y = (((dice(i, 5) * H + drift) % H) + H) % H, blink = 0.65 + 0.35 * Math.sin(time * (0.6 + dice(i, 8)) + i);
    g.globalAlpha = blink * (i % 3 ? 0.12 + dark * 0.75 : 0.6);
    const r = 0.5 + dice(i, 6) ** 3 * 1.9;
    // The smallest ones are squares: nobody can tell, and there are hundreds.
    if (r < 1.1) g.fillRect(dice(i, 1) * W - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
    else { g.beginPath(); g.arc(dice(i, 1) * W, y, r, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;

  // ---------- the city ----------
  const city = (blocks: Block[], depth: number, colour: string, pane: number, gap: number, chance: number) => {
    const l = layer(depth);
    enter(l);
    const left = -l.x / l.k, right = (W - l.x) / l.k;
    for (const c of blocks) {
      if (c.x + c.w < left || c.x - c.w > right) continue;
      g.fillStyle = colour; g.fillRect(c.x - c.w / 2, -c.h, c.w, c.h + 900);
      const p = power(c.x);
      if (p < 0.02) continue;
      g.fillStyle = ink.lit;
      const rooms = [new Path2D(), new Path2D(), new Path2D()];
      for (let y = 26, f = 0; y < c.h - 40; y += gap, f++) for (let x = 14, n = 0; x < c.w - pane - 8; x += pane * 2.3, n++) {
        const d = dice(c.seed + f * 7 + n, 2);
        if (d > chance) rooms[(f + n) % 3]!.rect(c.x - c.w / 2 + x, -c.h + y, pane, pane * 1.35);
      }
      rooms.forEach((r, i) => { g.globalAlpha = p * (0.62 + i * 0.09); g.fill(r); });
      g.globalAlpha = 1;
    }
  };
  city(FAR, 0.55, ink.far, 11, 40, 0.62);
  city(MID, 0.78, ink.mid, 17, 58, 0.6);

  const w = layer(1);
  enter(w);
  const glow = (x: number, y: number, r: number, strength: number, colour = ink.glow) => {
    if (strength <= 0.01) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = strength; g.drawImage(lightOf(colour), x - r, y - r, r * 2, r * 2); g.restore();
  };
  const left = -w.x / w.k, right = (W - w.x) / w.k;
  g.fillStyle = ink.ground; g.fillRect(left, 0, right - left, 3000);

  // A phone shows only the houses next door, so there all cards go to those.
  const doors = tall ? DOORS.map((d, i) => ({ ...d, b: i % 2 ? 5 : 4 })) : DOORS;
  NEAR.forEach((c, i) => {
    if (c.x + c.w < left || c.x - c.w > right) return;
    g.fillStyle = ink.near; g.fillRect(c.x - c.w / 2, -c.h, c.w, c.h); g.fillRect(c.x - c.w / 2 - 12, -c.h - 16, c.w + 24, 16);
    for (let f = 0; -c.h + 50 + f * FLOOR < -90; f++) for (let n = 0; n < COLS; n++) {
      const at = paneAt(c, n, f), door = doors.findIndex((d) => d.b === i && d.c === n && d.f === f);
      const got = door < 0 ? 0 : ramp(s, 15.05 + door * 0.13, 15.2 + door * 0.13), light = Math.max(got, dice(c.seed + f * 5 + n, 4) > 0.36 ? power(c.x) * 0.85 : 0);
      g.fillStyle = ink.glass; g.fillRect(at.x, at.y, 48, 66);
      if (light > 0.01) {
        g.globalAlpha = light; g.fillStyle = ink.lit; g.fillRect(at.x, at.y, 48, 66); g.globalAlpha = 1;
        g.fillStyle = ink.near; g.fillRect(at.x + 22, at.y, 4, 66);
        if (got) glow(at.x + 24, at.y + 33, 170, got * 0.8);
      }
    }
  });

  house(g, { s, time, ink, light: power(0), glow, tall });

  // ---------- voices ----------
  const born = 1 - ramp(s, 14.4, 15);
  VOICES.forEach((v, i) => { const grown = ramp(s, v.from, i === 4 ? 12.65 : Math.min(v.from + 2.6, 9)); if (born > 0 && grown > 0) ribbon(g, v, grown, born * quiet(s, v.from, i) * (tall && i === 4 ? 0.25 + 0.75 * ramp(s, 12.1, 12.5) : 1), time, ink[v.ink], i); });
  const met = ramp(s, 8.5, 9.2) * born;
  glow(HUB.x, HUB.y, 260 + 160 * ramp(s, 12, 12.8), met * (0.75 + 0.1 * Math.sin(time * 1.6)));

  // ---------- each card goes to one window ----------
  doors.forEach((d, i) => {
    const t = ramp(s, 14.55 + i * 0.13, 15.2 + i * 0.13);
    if (t <= 0 || t >= 1) return;
    const to = paneAt(NEAR[d.b]!, d.c, d.f), x1 = to.x + 24, y1 = to.y + 33;
    const spot = (u: number) => ({ x: mix(-60, x1, u), y: mix(-160, y1, u) - Math.sin(u * Math.PI) * 1150 });
    const at = spot(t), tip = spot(Math.min(1, t + 0.02));
    g.save(); g.strokeStyle = ink.glow; g.lineWidth = 5; g.lineCap = 'round';
    for (let u = 1; u < 9; u++) { const p = spot(Math.max(0, t - u * 0.025)), q = spot(Math.max(0, t - (u - 1) * 0.025)); g.globalAlpha = 0.7 - u * 0.075; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
    g.globalAlpha = 1; g.translate(at.x, at.y); g.rotate(Math.atan2(tip.y - at.y, tip.x - at.x) * 0.3);
    if (tall) g.scale(2, 2);
    g.fillStyle = ink.paper; g.fillRect(-46, -31, 92, 62);
    g.strokeStyle = ink.leaf; g.lineWidth = 5; g.beginPath(); g.moveTo(-46, -31); g.lineTo(0, 8); g.lineTo(46, -31); g.stroke(); g.restore();
    glow(at.x, at.y, 130, 0.5);
  });

  // ---------- lanterns, when the light is back ----------
  if (on > 0.2) for (let i = 0; i < 26; i++) {
    const rise = ramp(on, 0.2 + dice(i, 31) * 0.4, 1), size = 18 + dice(i, 32) * 30;
    const far = dice(i, 33) - 0.5, x = (tall ? far * 1500 : Math.sign(far) * (950 + Math.abs(far) * 2700)) + Math.sin(time * 0.4 + i) * 16, y = -500 - rise * (200 + dice(i, 34) * (tall ? 800 : 1450)) - Math.sin(time * 0.3 + i * 2) * 20;
    glow(x, y, size * 4, rise * 0.55);
    g.globalAlpha = rise; g.fillStyle = ink.flame; g.beginPath(); g.roundRect(x - size / 2, y - size * 0.65, size, size * 1.3, [size * 0.45, size * 0.45, size * 0.2, size * 0.2]); g.fill(); g.globalAlpha = 1;
  }
}

/** While somebody else is telling, a voice is only a faint line, so it never fights with the words. */
const quiet = (s: number, from: number, i: number) => mix(1, 0.1, Math.max(
  ramp(s, from + 1.35, from + 1.8) * (1 - ramp(s, 8.2, 8.8)), i === 4 ? 0 : ramp(s, 9.8, 10.4) * (1 - ramp(s, 12.2, 12.8))));

function ribbon(g: G, v: (typeof VOICES)[number], grown: number, alpha: number, time: number, colour: string, n: number) {
  const c1 = { x: v.x + v.side * 0.55, y: v.y - 420 }, c2 = { x: HUB.x + v.side * 1.5, y: HUB.y + 620 }, steps = 110;
  g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = colour; g.lineCap = g.lineJoin = 'round';
  for (let line = 0; line < 6; line++) {
    g.globalAlpha = alpha * (line === 0 ? 0.95 : 0.4); g.lineWidth = line === 0 ? 4 : 2; g.beginPath();
    for (let i = 0; i <= steps * grown; i++) {
      const u = i / steps, q = 1 - u;
      const x = q ** 3 * v.x + 3 * q * q * u * c1.x + 3 * q * u * u * c2.x + u ** 3 * HUB.x, y = q ** 3 * v.y + 3 * q * q * u * c1.y + 3 * q * u * u * c2.y + u ** 3 * HUB.y;
      // Loud and quiet like a voice, and calm at both ends.
      const loud = Math.sin(u * Math.PI) ** 0.7 * (0.35 + 0.65 * Math.abs(Math.sin(u * 23 + n * 2) * Math.sin(u * 9 + n)));
      const wave = loud * 46 * Math.sin(u * 60 - time * 2.2 + line * 0.55) * (1 - line * 0.13);
      if (i) g.lineTo(x + wave, y + wave * 0.25); else g.moveTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}

interface Home { s: number; time: number; ink: Ink; light: number; tall: boolean; glow(x: number, y: number, r: number, strength: number, colour?: string): void }

function house(g: G, { s, time, ink, light, glow, tall }: Home) {
  const fill = (path: string, colour: string) => { g.fillStyle = colour; g.fill(shape(path)); };
  const box = (x: number, y: number, w: number, h: number, colour: string) => { g.fillStyle = colour; g.fillRect(x, y, w, h); };
  const line = (path: string, colour: string, width: number, moves = false) => { g.strokeStyle = colour; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(moves ? new Path2D(path) : shape(path)); };
  const dot = (x: number, y: number, rx: number, ry: number, colour: string) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  const at = (x: number, y: number, seen: number, paint: () => void) => { if (seen <= 0) return; g.save(); g.globalAlpha = seen; g.translate(x, y); paint(); g.restore(); };
  const flicker = 0.9 + 0.1 * Math.sin(time * 7) * Math.sin(time * 4.3);
  const flame = (x: number, y: number, size: number, seen: number) => {
    if (seen <= 0) return;
    glow(x, y, size * 6, seen * 0.45 * flicker);
    g.globalAlpha = seen; fill(`M${x} ${y - size * 1.5}C${x + size * 0.9} ${y - size * 0.4} ${x + size * 0.6} ${y + size * 0.5} ${x} ${y + size * 0.5}C${x - size * 0.6} ${y + size * 0.5} ${x - size * 0.9} ${y - size * 0.4} ${x} ${y - size * 1.5}Z`, ink.flame); g.globalAlpha = 1;
  };
  const nani = ramp(s, 2.3, 2.8), papa = ramp(s, 3.7, 4.2) * (1 - ramp(s, 5.6, 6)), meera = ramp(s, 5.2, 5.7), kabir = ramp(s, 6.7, 7.2) * (tall ? 1 - ramp(s, 10, 10.4) * (1 - ramp(s, 12.4, 12.8)) : 1), // on a phone he would sit behind the words
     nana = ramp(s, 11.05, 11.4);

  // The roof first, because its wall hides the feet of whoever stands there.
  box(200, -1330, 130, 110, ink.metal); box(190, -1342, 150, 14, ink.trim); box(215, -1222, 12, 50, ink.metal); box(303, -1222, 12, 50, ink.metal);
  line('M-330 -1180V-1400M-372 -1384H-288M-360 -1360H-300M-350 -1336H-310', ink.metal, 5);
  at(-150, -1172, meera, () => {
    fill('M-30 0C-34 -45 -26 -88 -16 -104H14C26 -86 34 -45 34 0Z', ink.meera); fill('M-20 0-14 -50H16L24 0Z', ink.cloth);
    line('M10 -94L44 -128 62 -168', ink.meera, 13); line('M58 -158L66 -178', ink.skin, 9); line('M-14 -92L-30 -58', ink.meera, 12);
    dot(4, -128, 15, 18, ink.skin); fill('M-14 -124C-18 -152 2 -158 14 -150 20 -145 20 -138 18 -134 8 -140 -2 -136 -6 -122L-12 -110Z', ink.hair); line('M-12 -118C-24 -100 -18 -82 -24 -66', ink.hair, 9);
  });

  // ---------- walls ----------
  const wall = g.createLinearGradient(0, -1180, 0, 0); wall.addColorStop(0, ink['wall-2']); wall.addColorStop(1, ink.wall);
  g.fillStyle = wall; g.fillRect(-420, -1180, 840, 1180);
  for (let i = 0; i < 28; i++) box(-416 + i * 30, -1222, 16, 46, ink.wall);
  box(-436, -1236, 872, 16, ink.trim); box(-436, -1184, 872, 18, ink.trim); box(-430, -800, 860, 14, ink.trim); box(-430, -400, 860, 14, ink.trim); box(-420, -16, 840, 16, ink.trim);

  // ---------- windows ----------
  const pane = (x: number, y: number, w: number, h: number, lit: number, behind?: () => void) => {
    box(x - 12, y - 12, w + 24, h + 24, ink.trim); box(x, y, w, h, ink.glass);
    if (lit > 0.01) { g.globalAlpha = lit; box(x, y, w, h, ink.lit); g.globalAlpha = 1; }
    if (behind) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); behind(); g.restore(); }
    box(x + w / 2 - 3, y, 6, h, ink.trim); box(x, y + h * 0.3, w, 5, ink.trim); box(x - 20, y + h + 12, w + 40, 11, ink.trim);
    glow(x + w / 2, y + h / 2, w * 1.5, lit * 0.4);
  };
  for (const x of [-330, -70, 190]) pane(x, -1080, 140, 190, light);
  pane(-330, -700, 140, 190, light); pane(-80, -700, 140, 190, light);
  box(170, -715, 160, 245, ink.trim); box(182, -703, 136, 233, ink.glass); if (light > 0.01) { g.globalAlpha = light; box(182, -703, 136, 233, ink.lit); g.globalAlpha = 1; }

  // The one window that stays dark until somebody tells.
  const song = Math.max(nana, light * 0.95);
  box(114, -346, 252, 252, ink.trim); box(130, -330, 220, 220, ink.glass);
  if (song > 0.01) {
    glow(240, -215, 430, nana * 0.5 * flicker);
    g.save(); g.beginPath(); g.rect(130, -330, 220, 220); g.clip();
    g.globalAlpha = song; box(130, -330, 220, 220, ink.lit); g.globalAlpha = 1;
    at(238, -108, nana, () => {
      const sway = Math.sin(time * 1.3) * 2.5;
      fill('M-74 4C-72 -44 -44 -66 -14 -70H18C48 -64 68 -42 70 4Z', ink.nani); fill('M-14 -72 2 -46 18 -72Z', ink.cloth);
      box(-11, -88, 24, 22, ink['skin-2']); g.translate(sway, 0); g.rotate(-0.09);
      dot(2, -112, 27, 32, ink['skin-2']); fill('M-26 -112C-34 -150 -4 -156 12 -150 30 -146 34 -126 29 -108 26 -126 18 -132 2 -132 -12 -132 -20 -126 -26 -112Z', ink.grey);
      line('M-14 -114q5 5 10 0M8 -114q5 5 10 0', ink.hair, 2.6); dot(3, -92, 7, 7 + Math.sin(time * 2.4) * 2, ink.hair); fill('M-13 -99C-6 -107 0 -104 3 -101 6 -104 12 -107 19 -99 10 -98 -4 -98 -13 -99Z', ink.grey);
      g.rotate(0.09); line('M52 -18C78 -46 68 -74 78 -96', ink.nani, 19); dot(79, -104, 10, 12, ink['skin-2']);
    });
    g.restore();
  }
  // Its shutters stand open, so nothing covers the singer.
  box(66, -340, 44, 240, ink.trim); box(370, -340, 44, 240, ink.trim); for (let i = 0; i < 9; i++) { box(73, -328 + i * 25, 30, 9, ink.wall); box(377, -328 + i * 25, 30, 9, ink.wall); }
  box(58, -94, 364, 14, ink.trim);

  // ---------- the door ----------
  fill('M-158 -16V-232C-158 -302 38 -302 38 -232V-16Z', ink.trim); fill('M-140 -16V-228C-140 -284 20 -284 20 -228V-16Z', ink.door);
  if (light > 0.01) { g.globalAlpha = light * 0.8; fill('M-140 -16V-228C-140 -284 20 -284 20 -228V-16Z', ink.lit); g.globalAlpha = 1; }
  for (let i = 0; i <= 14; i++) { const x = -146 + i * 12.3, y = -250 + Math.abs(Math.sin((i / 14) * Math.PI * 3)) * 20 - Math.sin((i / 14) * Math.PI) * 14; dot(x, y, 7, 7, i % 2 ? ink.flame : ink.leaf); }
  box(-180, -16, 240, 16, ink.trim); box(-200, -2, 280, 12, ink.wall);
  glow(-10, -110, 330, nani * 0.4 * flicker);
  at(-60, -16, nani, () => {
    fill('M-38 0C-42 -52 -34 -96 -18 -112H16C30 -92 36 -50 40 0Z', ink.nani); fill('M-24 -106C-32 -152 -12 -170 6 -167 26 -163 27 -146 22 -128L10 -60 -8 0H-30C-34 -40 -30 -76 -24 -106Z', ink.leaf);
    dot(9, -140, 14, 17, ink.skin); fill('M-6 -138C-4 -160 16 -162 23 -146 14 -150 6 -148 0 -132Z', ink.grey); dot(11, -148, 2, 2, ink.papa);
    line('M12 -142q3 -2 6 0M12 -130q4 3 8 0', ink.hair, 1.6); line('M6 -96L30 -78 48 -86', ink.skin, 9); fill('M34 -88H72C70 -76 38 -76 34 -88Z', ink.metal);
  });
  flame(-7, -110, 9, nani);
  // One little lamp after another, from the moment Nani lights the first.
  for (let i = 0; i < 9; i++) { const x = -390 + i * 98; dot(x, -1240, 13, 6, ink.metal); flame(x, -1252, 8, Math.max(ramp(s, 4.9 + i * 0.07, 5.1 + i * 0.07), light)); }

  // ---------- the balcony ----------
  at(250, -478, kabir, () => {
    line('M-14 0L-18 52M14 0L20 48', ink.cloth, 17); dot(-20, 62, 13, 7, ink.metal); dot(24, 58, 13, 7, ink.metal);
    fill('M-34 4C-36 -40 -26 -68 -14 -76H14C28 -66 36 -40 34 4Z', ink.kabir); line('M-25 -62L-38 -36 -30 -14M25 -62L38 -36 30 -14', ink.wall, 14); line('M-25 -62L-38 -36 -31 -18M25 -62L38 -36 31 -18', ink.kabir, 11); dot(-30, -12, 6, 6, ink['skin-2']); dot(30, -12, 6, 6, ink['skin-2']);
    g.rotate(-0.1); dot(-2, -99, 17, 20, ink['skin-2']); fill('M-20 -98C-25 -124 -4 -128 8 -124 20 -119 20 -106 16 -96 12 -106 2 -110 -14 -108Z', ink.hair); line('M-11 -96q3 3 6 0M3 -96q3 3 6 0M-6 -86q4 2 8 0', ink.hair, 2);
  });
  box(100, -474, 300, 18, ink.trim); g.globalAlpha = 0.9; for (let i = 0; i <= 12; i++) box(104 + i * 24, -548, 4, 76, ink.metal); g.globalAlpha = 1; box(98, -556, 304, 9, ink.trim);

  // The song in the dark: Kabir hears it long before anyone knows whose it is.
  const heard = Math.max(ramp(s, 7.2, 7.6) * (1 - ramp(s, 8.4, 8.8)), ramp(s, 10.3, 10.7) * (1 - ramp(s, 12.4, 12.9)));
  if (heard > 0) for (let i = 0; i < 4; i++) {
    const u = (time * 0.11 + i / 4) % 1, x = 330 + Math.sin(u * 6 + i) * 18 + u * 26, y = -345 - u * 170;
    g.globalAlpha = heard * Math.sin(u * Math.PI) * 0.9; dot(x, y, 7, 5, ink.nana); line(`M${x + 6} ${y}V${y - 26}q10 3 11 13`, ink.nana, 3, true); g.globalAlpha = 1;
  }

  // ---------- the fuse box, the ladder and the torch ----------
  box(420, -690, 40, 74, ink.metal); line('M440 -690V-1180M440 -690C640 -760 900 -760 1300 -700', ink.metal, 4);
  at(0, 0, papa, () => {
    line('M618 0L452 -640M560 0L418 -560', ink.trim, 9); for (let i = 1; i < 12; i++) { const u = i / 12; line(`M${mix(618, 452, u)} ${-640 * u}L${mix(560, 410, u)} ${-640 * u + 6}`, ink.trim, 6); }
    line('M512 -470L520 -430 504 -396M492 -470L486 -440 478 -418', ink.cloth, 18); fill('M476 -462C472 -500 480 -524 490 -530H514C530 -520 532 -490 526 -458Z', ink.papa);
    line('M492 -516C470 -540 470 -580 458 -612', ink.papa, 13); line('M460 -606L455 -624', ink.skin, 10); line('M518 -514C532 -496 516 -482 498 -480', ink.papa, 12);
    dot(498, -550, 16, 19, ink.skin); fill('M484 -558C484 -580 512 -580 516 -562 518 -550 514 -540 510 -536 508 -548 504 -558 484 -558Z', ink.hair); line('M476 -546L490 -541', ink.metal, 6);
  });
  if (papa > 0) { // his torch
    const beam = g.createLinearGradient(476, -548, 436, -660); beam.addColorStop(0, ink.glow); beam.addColorStop(1, 'transparent');
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = papa * 0.5; g.fillStyle = beam; g.beginPath(); g.moveTo(476, -550); g.lineTo(385, -640); g.lineTo(475, -710); g.closePath(); g.fill(); g.restore();
    glow(474, -548, 30, papa * 0.6); glow(438, -650, 130, papa * 0.4);
  }

  // Strings of lamps that need the power.
  if (light > 0.01) for (const y of [-1160, -780, -380]) for (let i = 0; i < 24; i++) {
    const x = -412 + i * 36, dip = y + 16 + Math.abs(Math.sin(i * 0.52)) * 16;
    g.globalAlpha = light * (0.6 + 0.4 * Math.sin(time * 2 + i * 1.7)); dot(x, dip, 5, 6, i % 3 ? ink.flame : ink.leaf); g.globalAlpha = 1;
  }
}
