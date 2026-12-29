/** The parts every scene of the film is made of: movement, moving type, faces, voices, cards and paper. */
import { W, H } from './timing.ts';

export type G = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const C = {
  night: '#0c1621', deep: '#0a121c', blue: '#1b3147', steel: '#2b4a63', indigo: '#1c2546', green: '#1f5a42', leaf: '#6db58d', mint: '#a6d8b9', lit: '#ffdf94', flame: '#ffe9b8',
  ivory: '#f1ebdd', paper: '#f7f3e8', ink: '#1b2c3d', soft: '#5b6f80', mist: '#a9bccb', sky: '#7fb4d6', cobalt: '#5c8fc4', cork: '#c08e58', wood: '#7d4e29', gold: '#f0c76a', rose: '#e9b7b0',
};
export const DISPLAY = "'Red Hat Display Variable', 'Nirmala UI', sans-serif", TEXT = "'Hanken Grotesk Variable', 'Nirmala UI', sans-serif", HAND = "'Segoe Print', cursive";

export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const out = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
export const both = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
/** Goes a little too far and comes back, like something with weight. */
export const spring = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6.5 * x) * Math.cos(x * 9));
export const dice = (i: number, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export function at(g: G, x: number, y: number, paint: () => void, { scale = 1, turn = 0, alpha = 1 } = {}) {
  if (scale <= 0.001 || alpha <= 0.001) return;
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(scale, scale); g.globalAlpha *= alpha; paint(); g.restore();
}
export function box(g: G, x: number, y: number, w: number, h: number, r: number, colour: string | CanvasGradient, shadow = 0) {
  g.save();
  if (shadow) { g.shadowColor = '#0006'; g.shadowBlur = shadow; g.shadowOffsetY = shadow * 0.35; }
  g.fillStyle = colour; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.restore();
}
export const dot = (g: G, x: number, y: number, r: number, colour: string) => { if (r > 0) { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } };
export const fill = (g: G, colour: string | CanvasGradient) => { g.fillStyle = colour; g.fillRect(0, 0, W, H); };
export function line(g: G, pts: [number, number][], colour: string, width: number, part = 1) {
  if (part <= 0) return;
  g.strokeStyle = colour; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  const n = (pts.length - 1) * part;
  pts.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else if (i <= n) g.lineTo(x, y); else if (i - 1 < n) { const [a, b] = pts[i - 1]!, u = n - i + 1; g.lineTo(mix(a, x, u), mix(b, y, u)); } });
  g.stroke();
}
export function glow(g: G, x: number, y: number, r: number, colour: string, alpha: number) {
  if (alpha <= 0) return;
  const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, colour); l.addColorStop(1, 'transparent');
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= alpha; g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
}

export interface Type { size: number; colour?: string; weight?: number; font?: string; align?: 'left' | 'center' | 'right'; lead?: number; from?: number; to?: number; step?: number; track?: number }
export function setFont(g: G, { size, weight = 800, font = DISPLAY, track = font === DISPLAY ? -0.028 : 0 }: Type) {
  g.font = `${weight} ${size}px ${font}`; g.letterSpacing = `${track * size}px`; g.textBaseline = 'alphabetic';
}
/** Words rise out of their line one after another, and leave the same way. `t` is the scene's clock; `from` and `to` say when. y is the first baseline. */
export function words(g: G, text: string, x: number, y: number, t: number, o: Type) {
  const { size, colour = C.ivory, align = 'left', lead = 1.08, from = 0, to = 1e6, step = 0.055 } = o;
  if (t < from || t > to + 0.6) return;
  g.save(); setFont(g, o); g.fillStyle = colour; g.textAlign = 'left';
  let n = 0;
  text.split('\n').forEach((row, i) => {
    const parts = row.split(' '), gap = g.measureText(' ').width, widths = parts.map((p) => g.measureText(p).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1), base = y + i * size * lead;
    let px = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    g.save(); g.beginPath(); g.rect(px - size, base - size * 1.2, total + size * 2, size * 1.6); g.clip();
    parts.forEach((p, k) => {
      const come = out(seg(t, from + n * step, from + n * step + 0.75)), go = seg(t, to + n * 0.02, to + n * 0.02 + 0.4) ** 3;
      g.globalAlpha = Math.min(1, come * 1.6) * (1 - go);
      g.fillText(p, px, base + (1 - come) * size * 1.35 - go * size * 1.3);
      px += widths[k]! + gap; n++;
    });
    g.restore();
  });
  g.restore();
}
/** Plain text, wrapped to a width. Returns the height it took. */
export function plain(g: G, text: string, x: number, y: number, width: number, o: Type) {
  const { size, colour = C.ink, align = 'left', lead = 1.35 } = o;
  g.save(); setFont(g, o); g.fillStyle = colour; g.textAlign = align;
  let row = '', n = 0;
  for (const w of text.split(' ')) { if (row && g.measureText(`${row} ${w}`).width > width) { g.fillText(row, x, y + n++ * size * lead); row = w; } else row = row ? `${row} ${w}` : w; }
  g.fillText(row, x, y + n++ * size * lead); g.restore();
  return n * size * lead;
}
export const wide = (g: G, text: string, o: Type) => { g.save(); setFont(g, o); const w = g.measureText(text).width; g.restore(); return w; };

/** Everyone in the film is made up. */
export const FACES = {
  Nani: { long: true, hair: '#c9d0d3', skin: '#c98a62', top: '#3b8262', voice: '#6db58d' }, Papa: { long: false, hair: '#17120f', skin: '#c98a62', top: '#7fb4d6', voice: '#7fb4d6' },
  Meera: { long: true, hair: '#17120f', skin: '#c98a62', top: '#a6d8b9', voice: '#a6d8b9' }, Kabir: { long: false, hair: '#17120f', skin: '#a56a45', top: '#5c8fc4', voice: '#5c8fc4' },
  Maa: { long: true, hair: '#2a1810', skin: '#b87a52', top: '#f0c76a', voice: '#f0c76a' }, Rohan: { long: false, hair: '#3a2015', skin: '#d79a72', top: '#6db58d', voice: '#6db58d' },
  Ananya: { long: true, hair: '#2a1810', skin: '#d79a72', top: '#dfe6e4', voice: '#cfdfe6' },
};
export type Name = keyof typeof FACES;
const P = new Map<string, Path2D>();
const path = (d: string) => { let p = P.get(d); if (!p) P.set(d, p = new Path2D(d)); return p; };
export function face(g: G, name: Name, x: number, y: number, r: number, ring?: string) {
  const f = FACES[name];
  g.save(); g.translate(x, y); if (ring) dot(g, 0, 0, r + Math.max(3, r * 0.1), ring);
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.scale(r / 20, r / 20); g.translate(-20, -20);
  const f1 = (d: string, c: string) => { g.fillStyle = c; g.fill(path(d)); };
  f1('M0 0H40V40H0Z', '#2b4557');
  if (f.long) f1('M9 36C6 8 14 5 20 5s14 3 11 31Z', f.hair);
  f1('M4 42c0-10 7-13 16-13s16 3 16 13Z', f.top); f1('M16 24h8v6c0 4-8 4-8 0Z', f.skin);
  g.fillStyle = f.skin; g.beginPath(); g.ellipse(20, 19, 8, 9.5, 0, 0, TAU); g.fill();
  f1('M11 18C10 7 16 6 21 6c7 0 9 5 8 12-2-5-6-7-9-7-3 3-6 4-9 7Z', f.hair);
  dot(g, 17, 19.5, 0.9, '#24110c'); dot(g, 23, 19.5, 0.9, '#24110c');
  g.strokeStyle = '#24110c'; g.lineWidth = 0.9; g.lineCap = 'round'; g.stroke(path('M17.500 23.500c1.600 1.500 3.400 1.500 5 0')); g.restore();
}
/** A voice as bars. `done` is how much has been played; `live` makes it move. */
export function voice(g: G, x: number, y: number, w: number, h: number, colour: string, { seed = 1, live = -1, done = 1, rest = '#ffffff33', gap = 9, part = 1 } = {}) {
  const n = Math.floor(w / gap);
  for (let i = 0; i < n * part; i++) {
    const shape = 0.18 + 0.82 * Math.abs(Math.sin(i * 0.9 + seed * 3) * Math.sin(i * 0.21 + seed)) * (0.6 + 0.4 * dice(i, seed));
    const move = live < 0 ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(live * 7 + i * 0.7) * Math.sin(live * 3.1 + i * 0.23 + seed)), tall = Math.max(gap * 0.5, h * shape * move);
    g.fillStyle = i / n <= done ? colour : rest; g.beginPath(); g.roundRect(x + i * gap, y - tall / 2, gap * 0.5, tall, gap * 0.25); g.fill();
  }
}
export function play(g: G, x: number, y: number, r: number, colour: string, mark: string, part = 0) {
  dot(g, x, y, r, colour); g.fillStyle = mark; g.beginPath(); g.moveTo(x - r * 0.28, y - r * 0.42); g.lineTo(x + r * 0.46, y); g.lineTo(x - r * 0.28, y + r * 0.42); g.closePath(); g.fill();
  if (part > 0) { g.strokeStyle = colour; g.lineWidth = r * 0.16; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r * 1.28, -TAU / 4, -TAU / 4 + TAU * part); g.stroke(); }
}
export function chip(g: G, name: Name, x: number, y: number, r: number, colour: string) {
  face(g, name, x + r, y, r); plain(g, name, x + r * 2.5, y + r * 0.32, 900, { size: r * 0.95, weight: 700, colour, font: TEXT });
}
/** A quiet night sky for scenes that are not in the city. */
export function stars(g: G, t: number, n = 150, alpha = 0.6) {
  g.save(); g.fillStyle = '#e8f1f5';
  for (let i = 0; i < n; i++) { g.globalAlpha = alpha * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i))) * dice(i, 4); const r = 1 + dice(i, 3) * 2; g.beginPath(); g.arc(dice(i, 1) * W, (dice(i, 2) * H + t * 5 * dice(i, 6)) % H, r, 0, TAU); g.fill(); }
  g.restore();
}
/** Headline and one line under it: the same voice through the whole film. */
export function head(g: G, title: string, under: string, x: number, y: number, t: number, { size = 104, colour = C.ivory, soft = C.mist, align = 'left' as 'left' | 'center', from = 0.25, to = 1e6, small = 38 } = {}) {
  words(g, title, x, y, t, { size, colour, align, from, to });
  words(g, under, x, y + (title.split('\n').length - 1) * size * 1.08 + size * 0.38 + small * 1.1, t, { size: small, weight: 500, font: TEXT, colour: soft, align, from: from + 0.35, to: to + 0.05, step: 0.025, lead: 1.4 });
}
