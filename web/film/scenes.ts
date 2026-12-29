/** What is seen in each scene. `t` is seconds since the scene began. All people, words and pictures are made up. */
import boat from '../src/data/media/houseboat.svg';
import train from '../src/data/media/station.svg';
import hills from '../src/data/media/tea-hills.svg';
import { draw, readInk } from '../src/tale/draw.ts';
import { at, both, box, C, clamp, dice, dot, face, FACES, fill, glow, head, line, mix, out, plain, play, seg, spring, stars, TAU, TEXT, voice, wide, words, type G, type Name } from './kit.ts';
import { PLATES, SPOTS, type PlateId } from './plates.ts';
import { FPS, H, startOf, W, type SceneId } from './timing.ts';

let ink: ReturnType<typeof readInk>;
const pictures: HTMLImageElement[] = [];
let home: HTMLCanvasElement;
export async function load(el: Element) {
  ink = readInk(el);
  for (const src of [hills, boat, train]) { const i = new Image(); i.src = src; await i.decode(); pictures.push(i); }
  await Promise.all((Object.keys(PLATES) as PlateId[]).filter((id) => id !== 'paper' && id !== 'book').map(async (id) => { try { spots[id] = await (await fetch(`/film/plates/${id}/spots.json`)).json(); } catch { /* not photographed yet */ } }));
  // The family's own house as a photo.
  home = document.createElement('canvas'); home.width = 900; home.height = 640;
  draw(home.getContext('2d')!, { W: 900, H: 640, s: 17.9, time: 3, ink });
}
const city = (g: G, s: number, time: number) => { draw(g, { W, H, s, time, ink }); g.setTransform(1, 0, 0, 1, 0, 0); };
/** Pictures of the app's own pages, made by plates.mjs. */
const plates = new Map<string, HTMLImageElement>();
const plateAt = (id: PlateId, t: number) => { const { from, to } = PLATES[id]; return `${id}/${clamp(Math.round((t - from) * FPS), 0, Math.round((to - from) * FPS) - 1)}`; };
/** Loads what one moment needs. Old pictures are let go, because each is large. */
export async function prepare(time: number) {
  await Promise.all((Object.keys(PLATES) as PlateId[]).map(async (id) => {
    const t = time - startOf(PLATES[id].scene); if (t < PLATES[id].from - 0.1 || t > PLATES[id].to + 0.1) return;
    const key = plateAt(id, t); if (plates.has(key)) return;
    const image = new Image(); image.src = `/film/plates/${key}.jpg`; await image.decode();
    if (plates.size > 6) plates.delete(plates.keys().next().value!); plates.set(key, image);
  }));
}
/** Where things are on the app's screens: [x, y, width, height]. plates.mjs writes it down. */
const spots: Partial<Record<PlateId, Record<string, [number, number, number, number]>>> = {};
const spot = (id: PlateId, name: string) => spots[id]?.[name] ?? [0, 0, 10, 10] as const;
const middle = (id: PlateId, name: string) => { const [x, y, w, h] = spot(id, name); return [x + w / 2, y + h / 2] as const; };
type See = (x: number, y: number) => readonly [number, number];
/** One move of the camera: when, how long, the middle of what it sees, and how much of the app's width. */
type Move = [at: number, takes: number, x: number, y: number, wide: number];
const glide = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
function view(g: G, id: PlateId, t: number, moves: Move[]): See {
  let [, , x, y, wide] = moves[0]!;
  for (const [at, takes, mx, my, mw] of moves) { const k = glide(seg(t, at, at + takes)); x = mix(x, mx, k); y = mix(y, my, k); wide = mix(wide, mw, k); }
  wide *= 1 - 0.012 * Math.sin(t * 0.45); const tall = (wide * H) / W, p = PLATES[id];
  x = clamp(x + Math.sin(t * 0.6) * wide * 0.003, wide / 2, p.width - wide / 2); y = clamp(y + Math.cos(t * 0.5) * wide * 0.002, tall / 2, p.height - tall / 2);
  return plate(g, id, t, wide, x, y + tall / 2);
}
const side = document.createElement('canvas'); side.width = W; side.height = H;
/** The picture swings in from the side, like a page of glass that turns to the viewer. k: 0 is turned away, 1 is flat. */
function swing(g: G, k: number, paint: (g: G) => void, way = 1) {
  if (k >= 1) return paint(g);
  const s = side.getContext('2d')!; s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1; fill(s, C.deep); paint(s);
  const turn = (1 - k) * 0.95 * way, far = 2300, back = (1 - k) * 700, c = Math.cos(turn), n = Math.sin(turn), to = (u: number) => { const z = far + back + u * n; return [W / 2 + (u * c * far) / z, far / z] as const; };
  fill(g, C.deep);
  for (let x = 0; x < W; x += 4) { const [a, z] = to(x - W / 2), [b] = to(x + 4 - W / 2); g.drawImage(side, x, 0, 4, H, a, H / 2 - (H / 2) * z, b - a + 1, H * z); }
  g.fillStyle = `rgba(6,12,20,${0.6 * (1 - k)})`; g.fillRect(0, 0, W, H);
}
/** Light runs around something in the app, and a line leads to a few words about it. */
function callout(g: G, see: See, [sx, sy, sw, sh]: readonly number[], t: number, from: number, to: number, title: string, about: string, x: number, y: number) {
  const k = out(seg(t, from, from + 0.7)), gone = seg(t, to, to + 0.35); if (t < from || gone >= 1) return;
  const [ax, ay] = see(sx!, sy!), [bx, by] = see(sx! + sw!, sy! + sh!), pad = 9, w = bx - ax + pad * 2, h = by - ay + pad * 2, round = 2 * (w + h);
  g.save(); g.globalAlpha = 1 - gone;
  g.strokeStyle = C.lit; g.lineWidth = 5; g.lineCap = 'round'; g.shadowColor = C.gold; g.shadowBlur = 22; g.setLineDash([round * k, round]); g.beginPath(); g.roundRect(ax - pad, ay - pad, w, h, 14); g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
  const label = Math.max(wide(g, title, { size: 42 }), wide(g, about, { size: 27, weight: 500, font: TEXT })) + 56, tall = about ? 124 : 82, left = x + label / 2 < (ax + bx) / 2;
  const p: [number, number] = [left ? x + label : x, y + tall / 2], q: [number, number] = [left ? ax - pad : bx + pad, clamp(p[1], ay, by)];
  if (left ? q[0] > p[0] : q[0] < p[0]) line(g, [p, q], C.lit, 4, out(seg(t, from + 0.15, from + 0.7)));
  at(g, x + label / 2, y + tall / 2, () => { box(g, -label / 2, -tall / 2, label, tall, 22, '#12273af2', 34); g.strokeStyle = '#6db58d99'; g.lineWidth = 2; g.beginPath(); g.roundRect(-label / 2, -tall / 2, label, tall, 22); g.stroke(); plain(g, title, -label / 2 + 28, about ? -8 : 14, 900, { size: 42, colour: C.ivory }); if (about) plain(g, about, -label / 2 + 28, 36, 900, { size: 27, weight: 500, font: TEXT, colour: C.mint }); }, { scale: spring(seg(t, from + 0.2, from + 1)) });
  g.restore();
}
/** The cursor goes from one press to the next, and light spreads where it presses. */
function hand(g: G, see: See, t: number, stops: [at: number, to: readonly [number, number], rest?: 'rest'][], until: number) {
  const n = stops.findLastIndex(([s]) => t >= s); if (n < 0) return;
  const [was, a, rest] = stops[n]!, [then, b] = stops[Math.min(n + 1, stops.length - 1)]!, u = n + 1 < stops.length ? both(seg(t, Math.max(was + 0.3, then - 0.9), then - 0.08)) : 0, [x, y] = see(mix(a[0], b[0], u), mix(a[1], b[1], u));
  if (n > 0 && !rest && t < was + 0.55) { const [cx, cy] = see(...a), k = seg(t, was, was + 0.55); g.strokeStyle = C.lit; g.lineWidth = 6 * (1 - k); g.beginPath(); g.arc(cx, cy, 16 + 76 * out(k), 0, TAU); g.stroke(); glow(g, cx, cy, 170, C.gold, 0.5 * (1 - k)); }
  cursor(g, x, y, seg(t, stops[0]![0], stops[0]![0] + 0.4) * (1 - seg(t, until, until + 0.3)));
}
/** Dark at one edge, so that words can be read over the app. */
function shade(g: G, x0: number, y0: number, x1: number, y1: number, alpha: number) { const s = g.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, `rgba(10,18,28,${alpha})`); s.addColorStop(1, 'rgba(10,18,28,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H); }
/** Shows the app through a camera: how much of its width is seen, the middle of that, and the lower edge. Gives back where a place in the app is on the screen. */
function plate(g: G, id: PlateId, t: number, wide: number, middle: number, bottom: number) {
  const image = plates.get(plateAt(id, t)), { scale } = PLATES[id], tall = (wide * H) / W, x = middle - wide / 2, y = bottom - tall;
  g.imageSmoothingQuality = 'high'; if (image) g.drawImage(image, x * scale, y * scale, wide * scale, tall * scale, 0, 0, W, H);
  return (px: number, py: number) => [((px - x) / wide) * W, ((py - y) / tall) * H] as const;
}

export function photo(g: G, n: number, x: number, y: number, w: number, h: number) {
  const p = n === 3 ? home : pictures[n % 3]!, k = Math.max(w / 900, h / 640), sw = w / k, sh = h / k;
  g.drawImage(p, (900 - sw) / 2, n === 3 ? 640 - sh : (640 - sh) / 2, sw, sh, x, y, w, h);
}
function print(g: G, n: number, x: number, y: number, w: number, turn: number, o: { scale?: number; tape?: string } = {}) {
  at(g, x, y, () => { const h = w * 0.74; box(g, -w / 2, -h / 2, w, h + 34, 4, C.paper, 26); photo(g, n, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24); if (o.tape) { g.globalAlpha = 0.85; box(g, -52, -h / 2 - 16, 104, 30, 2, o.tape); } }, { turn, scale: o.scale ?? 1 });
}
const logoMark = (g: G, x: number, y: number, size: number, t: number, colour = C.leaf) => {
  [[5, 6], [11, 14], [17, 20], [23, 8]].forEach(([bx, h], i) => { const k = spring(seg(t, i * 0.09, i * 0.09 + 0.9)), beat = 1 + 0.12 * Math.sin(t * 5.2 + i * 1.4) * seg(t, 1, 1.6); line(g, [[x + (bx! - 14) * size, y - (h! / 2) * size * k * beat], [x + (bx! - 14) * size, y + (h! / 2) * size * k * beat]], colour, 3.2 * size * Math.min(1, k * 2), k > 0.02 ? 1 : 0); });
};

type Scene = (g: G, t: number, time: number) => void;
const QUOTES: { s: number; name: Name; text: string; x: number; y: number }[] = [
  { s: 3.2, name: 'Nani', text: 'I was lighting\nthe first diya.', x: 120, y: 500 }, { s: 4.7, name: 'Papa', text: 'I was up at\nthe fuse box.', x: 1010, y: 500 },
  { s: 6.2, name: 'Meera', text: 'I was counting stars.', x: 960, y: 330 }, { s: 7.7, name: 'Kabir', text: 'I heard\nsomeone sing.', x: 120, y: 500 },
];

const SCENES: Record<SceneId, Scene> = {
  dark(g, t, time) {
    city(g, mix(0, 0.12, t / 4.8) + both(seg(t, 2.3, 4.6)) * 1.5, time);
    words(g, 'One Diwali night.', W / 2, 330, t, { size: 150, align: 'center', from: 0.35, to: 2.05 });
    words(g, 'One power cut.', 90, 420, t, { size: 135, from: 2.75, to: 4.3 });
    g.fillStyle = C.deep; g.globalAlpha = 1 - seg(t, 0, 0.7); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  },
  quotes(g, t, time) {
    const n = Math.min(3, Math.floor(t / 2.4)), u = t - n * 2.4, q = QUOTES[n]!, before = n ? QUOTES[n - 1]!.s : 1.62;
    city(g, mix(before, q.s, both(seg(u, 0, 0.95))) + 0.06 * seg(u, 0.95, 2.4), time);
    const centre = q.name === 'Meera', cx = centre ? W / 2 - 170 : q.x;
    at(g, 0, 0, () => { face(g, q.name, cx + 38, q.y - 180, 38, FACES[q.name].voice); plain(g, q.name, cx + 98, q.y - 167, 400, { size: 38, weight: 700, font: TEXT, colour: C.ivory }); voice(g, cx + 230, q.y - 180, 160, 44, FACES[q.name].voice, { seed: n + 1, live: time }); }, { alpha: seg(u, 0.55, 0.85) * (1 - seg(u, 2.1, 2.35)) });
    words(g, q.text, q.x, q.y, u, { size: 116, from: 0.6, to: 1.98, align: centre ? 'center' : 'left', step: 0.045 });
  },
  sky(g, t, time) {
    city(g, mix(7.76, 9.55, both(seg(t, 0, 1.5))), time);
    words(g, 'Everyone\nremembers a\ndifferent piece.', 1000, 420, t, { size: 118, from: 0.9, to: 4.2 });
  },
  logo(g, t) {
    fill(g, C.deep); stars(g, t, 120, 0.5); glow(g, W / 2, 400, 700, '#6db58d', 0.28 * out(seg(t, 0, 1)));
    for (let i = 0; i < 3; i++) { const r = out(seg(t, i * 0.14, 1.7 + i * 0.14)); g.strokeStyle = [C.mint, C.leaf, C.lit][i]!; g.globalAlpha = (1 - r) * 0.8; g.lineWidth = 6; g.beginPath(); g.arc(W / 2, 390, r * 1100, 0, TAU); g.stroke(); } g.globalAlpha = 1;
    logoMark(g, W / 2, 390, 11, t);
    words(g, 'Do Yaadein', W / 2, 720, t, { size: 190, align: 'center', from: 0.45, step: 0.12 });
    words(g, 'Turns family voices into postcards.', W / 2, 820, t, { size: 50, weight: 500, font: TEXT, colour: C.mist, align: 'center', from: 1 });
  },
  ways(g, t, time) {
    fill(g, C.ivory);
    words(g, 'Three ways to keep a voice.', 110, 200, t, { size: 110, colour: C.ink, from: 0.15 });
    const cards = [['Memory conversation', 'Everyone tells the same memory, and sees what they missed.', C.green, C.mint], ['Board', 'One person speaks about many. Each hears only their part.', C.steel, C.sky], ['Our Day', 'Tell your day, and choose who may hear it.', '#5b4a78', C.gold]] as const;
    cards.forEach(([name, about, back, front], i) => {
      const k = spring(seg(t, 0.4 + i * 0.28, 1.5 + i * 0.28)), x = 110 + i * 580, y = 290 + (1 - k) * 900;
      box(g, x, y, 540, 690, 36, back, 30);
      const cx = x + 270, cy = y + 225, go = seg(t, 1.2 + i * 0.28, 2.4 + i * 0.28);
      for (let n = 0; n < 5; n++) {
        const a = -TAU / 4 + (n / 5) * TAU + (i === 2 ? 0 : t * 0.15), px = cx + Math.cos(a) * 150, py = cy + Math.sin(a) * 150, flow = (time * 0.55 + n * 0.2) % 1, far = i === 0 ? 1 - flow : flow;
        if (i < 2) { line(g, [[cx, cy], [px, py]], '#ffffff40', 4, out(go)); if (go === 1) dot(g, mix(cx, px, far), mix(cy, py, far), 8, front); dot(g, px, py, 24 * spring(go), front); }
        else { const chosen = n === 1 || n === 3; if (chosen) line(g, [[cx, cy], [px, py]], front, 5, out(go)); g.globalAlpha = chosen ? 1 : 0.28; dot(g, px, py, 24 * spring(go), chosen ? front : '#fff'); g.globalAlpha = 1; }
      }
      dot(g, cx, cy, 46 * k, C.ivory); logoMark(g, cx, cy, 1.9, Math.max(0, t - 0.8 - i * 0.28), back);
      plain(g, name, x + 42, y + 478, 480, { size: 47, colour: C.ivory, track: -0.03 }); plain(g, about, x + 42, y + 542, 450, { size: 31, weight: 500, font: TEXT, colour: '#ffffffd0' });
    });
  },
  alone(g, t, time) {
    fill(g, C.green); glow(g, 1400, 500, 900, '#6db58d', 0.25);
    head(g, 'Everyone\ntells it alone.', 'A private link, and your own phone.\nNo group call, so the app always\nknows who said what.', 110, 360, t, { size: 112, soft: '#cfe6d8' });
    (['Nani', 'Papa', 'Meera', 'Kabir'] as Name[]).forEach((n, i) => {
      const k = spring(seg(t, 0.45 + i * 0.18, 1.7 + i * 0.18));
      phone(g, 1040 + (i % 2) * 380 + (i > 1 ? 60 : 0) + 100, (i > 1 ? 785 : 265) + (1 - k) * 1100 + Math.sin(time * 1.1 + i) * 7 + (i % 2) * 34, 320, 470, (i % 2 ? 1 : -1) * 0.035, () => {
        face(g, n, 0, -110, 58, FACES[n].voice); plain(g, n, 0, 0, 300, { size: 36, align: 'center', colour: C.ivory });
        voice(g, -120, 70, 240, 90, FACES[n].voice, { seed: i + 1, live: time, gap: 11 });
        dot(g, -58, 170, 8 + 2 * Math.sin(time * 5), '#e07a7a'); plain(g, `0:${String(Math.floor(12 + i * 7 + t)).padStart(2, '0')}`, -36, 181, 200, { size: 30, weight: 600, font: TEXT, colour: C.mist });
      });
    });
  },
  /** The app's real recording page. The camera comes closer while the pen writes, and goes back for Saathi's question. */
  paper(g, _, time) {
    const t = time - startOf('paper'), near = both(seg(t, 2.1, 3.2)) * (1 - both(seg(t, 4.7, 5.7)));
    plate(g, 'paper', t, mix(mix(1440, 1400, seg(t, 5.7, 9.6)), 1040, near), 740, mix(832, 648, near));
    const say = (title: string, about: string, from: number, to?: number) => { words(g, title, 110, 1026, t, { size: 104, from, to }); words(g, about, 1810, 1014, t, { size: 38, font: TEXT, weight: 500, align: 'right', colour: '#a9c0cf', track: 0, from: from + 0.2, to }); };
    say('Just speak.', 'Your words appear as you say them.', 0.15, 1.7); say('Saathi asks.', 'Go quiet, and one gentle question helps you on.', 5.6);
  },
  proof(g, t) {
    fill(g, C.night); stars(g, t, 90, 0.35);
    head(g, 'Every point has proof.', 'Press it, and hear the exact seconds where it was said.', W / 2, 210, t, { size: 128, align: 'center', to: 5.5 });
    head(g, 'No proof? No point.', 'If a line cannot be traced to a voice, the app drops it.', W / 2, 210, t, { size: 128, align: 'center', from: 5.9 });
    const x0 = 160, w = 1600, y = 850, a = x0 + w * 0.52, b = x0 + w * 0.66, on = out(seg(t, 1.7, 2.3)), lost = seg(t, 6.1, 7.1), playing = seg(t, 3, 5.6);
    voice(g, x0, y, w, 210, C.leaf, { seed: 2, gap: 13, done: -1, rest: '#4b6a7e', part: out(seg(t, 0.4, 2)) });
    if (on > 0) { g.save(); box(g, a - 14, y - 135 * on, b - a + 28, 270 * on, 22, '#ffdf9426'); g.beginPath(); g.rect(a, 0, (b - a) * playing, H); g.clip(); voice(g, x0, y, w, 210, C.lit, { seed: 2, gap: 13 }); g.restore(); }
    g.globalAlpha = on; plain(g, '0:31', a, y + 190, 200, { size: 34, weight: 600, font: TEXT, colour: C.lit }); plain(g, '0:36', b, y + 190, 200, { size: 34, weight: 600, font: TEXT, colour: C.lit, align: 'right' }); g.globalAlpha = 1;
    const k = spring(seg(t, 2.2, 3.2)), cx = mix((a + b) / 2, 1290, seg(t, 5.7, 6.4)), cy = 520;
    line(g, [[(a + b) / 2, y - 135], [(a + b) / 2, 640], [cx, 600]], C.lit, 4, out(seg(t, 2, 2.6)));
    at(g, cx, cy, () => { box(g, -400, -95, 800, 190, 30, C.paper, 40); face(g, 'Meera', -312, 0, 52); plain(g, 'Counted two hundred stars', -230, -8, 600, { size: 38, colour: C.ink, track: -0.03 }); plain(g, 'Meera, 0:31', -230, 42, 500, { size: 30, weight: 500, font: TEXT, colour: C.soft }); play(g, 335, 0, 36, C.green, C.paper, playing); }, { scale: k });
    // a point without a voice falls to dust
    const g2 = spring(seg(t, 5.8, 6.6)); if (g2 > 0) for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) {
      const d = seg(lost, dice(i * 7 + j, 2) * 0.35, 1), fx = 130 + i * 43 + d * (dice(i, j + 3) - 0.2) * 260, fy = 425 + j * 38 + d * d * (300 + dice(j, i + 5) * 420);
      g.save(); g.globalAlpha = (1 - d) * g2; g.translate(fx, fy); g.rotate(d * (dice(i + j, 8) - 0.5) * 4); g.beginPath(); g.rect(0, 0, 43.500, 38.500); g.clip(); g.translate(-i * 43, -j * 38);
      box(g, 0, 0, 688, 190, 30, '#5b6f80'); plain(g, 'It rained all evening?', 48, 86, 640, { size: 42, colour: '#dfe7ec', track: -0.03 }); plain(g, 'Nobody said this', 48, 136, 640, { size: 30, weight: 500, font: TEXT, colour: '#c3ced7' }); g.restore();
    }
  },
  missed(g, t, time) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, C.deep); sky.addColorStop(1, C.blue); fill(g, sky); stars(g, time, 120, 0.6);
    if (t < 5.6) {
      head(g, 'Then the stories meet.', 'The app compares them, moment by moment.', 110, 190, t, { size: 118, to: 4.4 });
      const who: Name[] = ['Nani', 'Papa', 'Meera', 'Kabir'], cols = ['The dark', 'The fuse box', 'The stars', 'Who sang'], has = [[1, 0, 0, 1], [1, 1, 0, 0], [1, 1, 1, 0], [1, 0, 1, 0]], zoom = 1 + 5 * both(seg(t, 4.5, 5.6));
      g.save(); g.translate(1580, 930); g.scale(zoom, zoom); g.translate(-1580, -930);
      who.forEach((n, r) => { const y = 480 + r * 150; face(g, n, 170, y, 46, FACES[n].voice); line(g, [[240, y], [1750, y]], '#ffffff2a', 5, out(seg(t, 0.4 + r * 0.1, 1.5 + r * 0.1))); });
      cols.forEach((c, i) => {
        const x = 560 + i * 340, k = seg(t, 0.8 + i * 0.6, 1.4 + i * 0.6), ys = who.map((_, r) => r).filter((r) => has[r]![i]);
        plain(g, c, x, 390, 330, { size: 36, weight: 700, align: 'center', colour: `rgba(241,235,221,${k})`, font: TEXT });
        line(g, [[x, 480 + ys[0]! * 150], [x, 480 + ys.at(-1)! * 150]], C.gold, 6, out(k)); ys.forEach((r) => dot(g, x, 480 + r * 150, 24 * spring(k), FACES[who[r]!].voice));
        who.forEach((_, r) => { if (!has[r]![i] && k === 1) { g.strokeStyle = r === 3 && i === 3 ? C.lit : '#ffffff40'; g.lineWidth = 4; g.setLineDash([9, 9]); g.beginPath(); g.arc(x, 480 + r * 150, 22 + (r === 3 && i === 3 ? 5 * Math.sin(time * 6) : 0), 0, TAU); g.stroke(); g.setLineDash([]); } });
      });
      glow(g, 1580, 930, 200, C.lit, seg(t, 3.4, 4)); g.restore();
    }
    const c = out(seg(t, 4.7, 5.5)); if (c <= 0) return;
    g.save(); g.beginPath(); g.arc(1580, 930, c * 2100, 0, TAU); g.clip();
    const m = (name: string) => middle('missed', name), paper = (n: number) => m(`paper${n}`), [sx, sy] = m('song'), [cx, cy] = m('clock'), [tx, ty] = m('stars'), [nx, ny] = m('never');
    const see = view(g, 'missed', t, [[0, 0, 800, 560, 1600], [6, 1, sx - 130, sy + 60, 1020], [7.05, 0.8, ...paper(1), 1190], [12.75, 0.7, sx - 90, sy + 60, 900], [13.5, 0.55, cx + 200, cy, 1000], [14.05, 0.8, ...paper(2), 1390], [17.05, 0.75, tx, ty, 1000], [17.95, 0.7, ...paper(3), 1240], [20.35, 0.75, nx - 100, ny, 1000], [21.25, 0.7, ...paper(4), 1190]]);
    const k = 1 - seg(t, 6.3, 6.8); if (k > 0) shade(g, 0, H, 0, H - 420, 0.95 * k * seg(t, 5, 5.5));
    words(g, 'See what you missed.', 110, 990, t, { size: 118, from: 5.05, to: 6.35 }); words(g, 'Tap a note to look closer.', 1810, 984, t, { size: 40, font: TEXT, weight: 500, align: 'right', colour: C.mint, from: 5.3, to: 6.35 });
    const tell = (name: string, from: number, to: number, title: string, about: string, x: number, y: number) => callout(g, see, spot('missed', name), t, from, to, title, about, x, y);
    tell('who1', 8.3, 11.35, 'Who said it', 'and the exact second', 1530, 330); tell('voice1', 9, 11.35, 'Their real voice', 'never an AI one', 40, 320);
    tell('words1', 9.8, 11.35, 'The words around it', 'nothing is twisted', 1475, 590); tell('sure1', 10.5, 11.35, 'How sure it is', 'said in plain words', 50, 690);
    tell('one2', 15, 16.8, 'Papa says nine', 'in his own voice', 70, 290); tell('two2', 15.4, 16.8, 'Meera says ten', 'in her own voice', 1500, 530); tell('sure2', 15.9, 16.8, 'It picks no winner', 'every version stays', 70, 770);
    tell('line3', 18.8, 20.15, 'Where it belongs', 'between two things you told', 1190, 262); tell('ask4', 22.1, 99, 'What nobody told', 'a question to ask at home', 1500, 225);
    hand(g, see, t, [[5.6, [1500, 900]], [7, m('open1')], [8.7, m('voice1')], [11.7, m('mark1')], [12.7, m('close1')], [14, m('open2')], [17, m('close2')], [17.9, m('open3')], [18.9, [1190, 760], 'rest'], [20.3, m('close3')], [21.2, m('open4')]], 21.9);
    g.restore();
  },
  /** The app's real postcard. A cursor turns its pages, plays a voice and saves it. */
  book(g, _, time) {
    const t = time - startOf('book'), see = plate(g, 'book', t, 1600, 840, 930);
    head(g, 'It becomes\na postcard.', 'A scrapbook of\nyour story, with\nreal voices inside.', 64, 350, t, { size: 72, to: 5.6 });
    head(g, 'Keep it\nforever.', 'Save every postcard\nas a PDF.', 64, 350, t, { size: 92, from: 6.1 });
    const stops: [number, readonly [number, number]][] = [[0.3, [1500, 1000]], [1.4, SPOTS.next], [2.7, SPOTS.voice], [3.9, SPOTS.next], [7.9, SPOTS.download], [99, SPOTS.download]];
    const n = stops.findLastIndex(([s]) => t >= s); if (n < 0) return;
    const [was, a] = stops[n]!, [then, b] = stops[Math.min(n + 1, stops.length - 1)]!, u = both(seg(t, Math.max(was + 0.35, then - 1), then - 0.12)), [x, y] = see(mix(a[0], b[0], u), mix(a[1], b[1], u));
    if (n > 0 && t < was + 0.5) { const [cx, cy] = see(...a), k = seg(t, was, was + 0.5); g.strokeStyle = C.lit; g.lineWidth = 5 * (1 - k); g.beginPath(); g.arc(cx, cy, 20 + 60 * out(k), 0, TAU); g.stroke(); }
    cursor(g, x, y, seg(t, 0.3, 0.7));
  },
  photos(g, t, time) {
    fill(g, '#d9e6ea');
    const a = both(seg(t, 2.4, 3.3)), b = both(seg(t, 4.7, 5.5));
    head(g, 'One wall for everyone’s photos.', '', W / 2, 170, t, { size: 104, colour: C.ink, align: 'center', to: 2.1 });
    head(g, 'An album that fills itself.', '', W / 2, 170, t, { size: 104, colour: C.ink, align: 'center', from: 2.6, to: 4.4 });
    head(g, 'One postcard from all of you.', '', W / 2, 170, t, { size: 104, colour: C.ink, align: 'center', from: 4.8 });
    const rope = (x: number) => 330 + 60 * (1 - (2 * x / W - 1) ** 2); g.globalAlpha = 1 - a; line(g, Array.from({ length: 41 }, (_, i) => [i * 48, rope(i * 48)] as [number, number]), '#8c7f60', 6, out(seg(t, 0.1, 1))); for (let i = 0; i < 24; i++) { const x = 40 + i * 80; dot(g, x, rope(x) + 14, 9 * seg(t, 0.2 + i * 0.03, 0.5 + i * 0.03), i % 2 ? C.gold : C.leaf); } g.globalAlpha = 1;
    if (b > 0) at(g, W / 2, 640, () => { box(g, -690, -370, 1380, 740, 20, C.paper, 50); }, { scale: b, turn: (1 - b) * -0.1 });
    if (a > 0 && b < 1) { g.globalAlpha = a * (1 - b); box(g, 200, 270, 740, 720, 10, C.paper, 40); box(g, 960, 270, 740, 720, 10, C.paper, 40); g.globalAlpha = 1; }
    for (let i = 0; i < 4; i++) {
      const k = spring(seg(t, 0.3 + i * 0.2, 1.4 + i * 0.2)), wx = 270 + i * 460, hang = [wx, rope(wx) + 190 + (1 - k) * -1000, Math.sin(time * 1.6 + i) * 0.03 + (i % 2 ? 0.03 : -0.03), 380] as const;
      const grid = [390 + (i % 2) * 360 + (i > 1 ? 400 : 0), i % 2 ? 800 : 460, (i % 2 ? 1 : -1) * 0.04, 400] as const, one = [470 + i * 325, 480 + (i % 2) * 16, (i % 2 ? 1 : -1) * 0.025, 300] as const;
      const v = (n: 0 | 1 | 2 | 3) => mix(mix(hang[n], grid[n], a), one[n], b);
      print(g, i, v(0), v(1), v(3), v(2), { tape: a > 0.5 ? [C.gold, C.leaf, C.rose, C.sky][i] : undefined });
      const n = (['Nani', 'Papa', 'Meera', 'Kabir'] as Name[])[i]!, p = spring(seg(t, 5.3 + i * 0.12, 6.1 + i * 0.12)); at(g, 370 + i * 325, 745, () => { face(g, n, 40, 0, 40, FACES[n].top); play(g, 112, 0, 26, C.green, C.paper); voice(g, 154, 0, 90, 44, C.green, { seed: i + 2 }); plain(g, ['First diya', 'Fuse box', 'Stars', 'The song'][i]!, 0, 105, 300, { size: 36, colour: C.ink, track: -0.02 }); }, { scale: p });
    }
  },
  /** The app's real postcard, while its words change from one language to the next. */
  languages(g, t) {
    const [nx, ny] = middle('words', 'note'), see = view(g, 'words', t, [[0, 0, 800, 480, 1600], [0.5, 1.3, 1120, ny - 70, 960], [5.6, 1.4, 1150, ny - 40, 880]]);
    const names = ['English', 'हिन्दी', 'বাংলা', 'ગુજરાતી', 'मराठी'], changes = [1.5, 2.7, 3.9, 5.1], slide = changes.reduce((n, c) => n + out(seg(t, c - 0.15, c + 0.45)), 0);
    for (const c of changes) { const k = seg(t, c, c + 0.9); if (k > 0 && k < 1) { const [x, y] = see(nx, ny); glow(g, x, y, 700, C.lit, 0.4 * (1 - k)); } }
    shade(g, 0, 0, 0, 340, 0.92 * seg(t, 0.4, 1)); shade(g, W, 0, W - 760, 0, 0.8 * seg(t, 1, 1.8));
    names.forEach((name, i) => { const x = W / 2 + (i - slide) * 330, near = 1 - clamp(Math.abs(i - slide)); g.globalAlpha = clamp(1.2 - Math.abs(i - slide) * 0.36) * seg(t, 0.5, 1); at(g, x, 110, () => { box(g, -145, -44, 290, 88, 44, near > 0.5 ? C.leaf : '#1b3147', near > 0.5 ? 26 : 0); plain(g, name, 0, 15, 300, { size: 42, weight: 700, font: TEXT, align: 'center', colour: near > 0.5 ? '#0d1b14' : C.ivory }); }, { scale: 0.9 + 0.2 * near }); g.globalAlpha = 1; });
    words(g, 'Read it in\n23 languages.', 1412, 400, t, { size: 72, from: 1.3 });
    callout(g, see, spot('words', 'voice'), t, 2.1, 99, 'The voice stays', 'only the words change', 1450, 690);
  },
  /** A real board: a doubtful line waits until its speaker chooses, and then one person opens a private card. */
  board(g, t) {
    const m = (name: string) => middle('sort', name), [hx, hy] = m('line2'), [bx, by] = m('box'), opened = out(seg(t, 7.55, 8.3));
    if (opened < 1) swing(g, out(seg(t, -0.2, 1.1)), (g) => {
      const see = view(g, 'sort', t, [[0, 0, 750, 470, 1500], [0.7, 2, 720, 480, 1430], [2.7, 0.9, hx + 60, hy, 1020], [4, 0.8, bx + 130, by, 1240], [6.45, 0.8, 720, 480, 1430]]);
      [0, 1, 3].forEach((n, i) => { const [x, y, w, h] = spot('sort', `line${n}`), k = seg(t, 0.9 + i * 0.28, 1.9 + i * 0.28); if (k > 0 && k < 1) { const [a, b] = see(x, y), [c, d] = see(x + w, y + h), at = mix(a, c, out(k)); g.save(); g.beginPath(); g.rect(a, b, at - a, d - b); g.clip(); glow(g, at, (b + d) / 2, 260, C.leaf, 0.9 * (1 - k)); g.restore(); } });
      head(g, 'Speak once\nabout everyone.', 'The app sorts your words\ninto private cards.', 1362, 400, t, { size: 66, to: 2.5 });
      const told = seg(t, 0.4, 0.9) * (1 - seg(t, 2.4, 2.8)); if (told > 0) { g.save(); g.globalAlpha = told; voice(g, 1364, 680, 440, 110, FACES.Maa.voice, { seed: 5, live: t }); (['Meera', 'Kabir', 'Rohan'] as Name[]).forEach((n, i) => at(g, 1410 + i * 170, 850, () => face(g, n, 0, 0, 52, FACES[n].voice), { scale: spring(seg(t, 1.1 + i * 0.28, 2 + i * 0.28)) })); g.restore(); }
      callout(g, see, spot('sort', 'line2'), t, 2.95, 3.85, 'Not sure? It waits.', 'nobody gets this line yet', 700, 800);
      head(g, 'When unsure,\nit holds back.', 'Only the speaker decides\nwho may hear a line.', 1330, 420, t, { size: 82, from: 4.4, to: 6.35 });
      hand(g, see, t, [[1, [1100, 700]], [1.7, m('voice')], [3.9, m('choose')], [5.3, m('kabir')], [6.3, m('send')]], 6.9);
      // The line leaves as a lantern.
      const fly = seg(t, 6.85, 7.75); if (fly > 0) { const [x, y] = see(hx - 200, hy), u = both(fly), px = mix(x, 1190, u), py = mix(y, 520, u) - Math.sin(u * Math.PI) * 240; glow(g, px, py, 260, C.gold, 0.8); box(g, px - 26, py - 34, 52, 68, 18, C.lit, 20); }
    });
    if (opened <= 0) return;
    g.save(); g.beginPath(); g.arc(1190, 520, opened * 2100, 0, TAU); g.clip();
    const c = (name: string) => middle('card', name), see = view(g, 'card', t, [[7, 0, 770, 500, 1500], [8.4, 5, 775, 495, 1450]]);
    head(g, 'Only Kabir\nopens this.', 'His own lines,\nin Maa’s own voice.', 70, 400, t, { size: 92, from: 8.1, to: 11.4 }); head(g, 'Nobody else\nlearns of it.', 'Each person sees\nonly their own card.', 70, 400, t, { size: 74, from: 11.8 });
    hand(g, see, t, [[8.6, [1300, 880]], [9.7, c('next')], [11.2, c('voice')]], 12.6);
    g.restore();
  },
  /** The real check on a work board. When everything is checked, the cards rise into the night. */
  work(g, t) {
    const m = (name: string) => middle('send', name), draw = (g: G) => view(g, 'send', t, [[0, 0, 750, 440, 1500], [0.4, 1.2, 730, 560, 1460], [4.1, 1.5, 750, 500, 1500]]);
    if (t < 1) { swing(g, out(seg(t, -0.2, 0.95)), draw, -1); return; }
    const see = draw(g);
    [0, 1, 2, 3].forEach((n) => { const k = seg(t, 1.1 + n * 0.55, 1.9 + n * 0.55); if (k > 0 && k < 1) { const [x, y] = see(...m(`check${n}`)); glow(g, x + 200, y - 60, 420, C.leaf, 0.55 * (1 - k)); } });
    head(g, 'At work, you\ncheck first.', 'The manager sees every card\nbefore anyone gets it.', 1385, 400, t, { size: 82, from: 1, to: 3.7 }); head(g, 'Then it\ngoes out.', 'To each person alone,\nand never shared.', 1385, 400, t, { size: 104, from: 4.4 });
    hand(g, see, t, [[1, [260, 700]], ...[0, 1, 2, 3].map((n): [number, readonly [number, number]] => [1.1 + n * 0.55, m(`check${n}`)]), [3.9, m('send')]], 4.6);
    const [x, y] = see(...m('send')), who: Name[] = ['Ananya', 'Rohan', 'Kabir', 'Meera'];
    who.forEach((n, i) => {
      const u = seg(t, 4 + i * 0.16, 6.9 + i * 0.16); if (u <= 0 || u >= 1) return; const e = out(u * 0.55), px = mix(x, 250 + i * 330, e) + Math.sin(t * 2 + i) * 18, py = mix(y, -160, u ** 1.15);
      for (let k = 1; k < 9; k++) { g.globalAlpha = 0.4 * (1 - k / 9); dot(g, px - Math.sin(t * 2 + i - k * 0.2) * 10, py + k * 22, 7 - k * 0.6, C.lit); } g.globalAlpha = 1;
      glow(g, px, py, 230, C.gold, 0.6); at(g, px, py, () => { box(g, -92, -62, 184, 124, 12, C.paper, 30); line(g, [[-88, -56], [0, 14], [88, -56]], '#c9bfa6', 4); face(g, n, 0, 8, 32, C.leaf); }, { turn: Math.sin(t * 1.7 + i) * 0.1, scale: spring(seg(u, 0, 0.3)) });
    });
  },
  /** Our Day, on the app's real screens: the choice, Play all, and the question to ask. */
  day(g, t) {
    const h = (name: string) => middle('hears', name), d = (name: string) => middle('today', name), b = out(seg(t, 4.6, 5.4));
    if (b < 1) {
      const see = view(g, 'hears', t, [[0, 0, 740, 450, 1480], [1, 0.9, 790, 410, 1080], [3.7, 0.9, 760, 440, 980]]);
      shade(g, 0, H, 0, H - 380, 0.95 * (1 - seg(t, 1, 1.4)));
      words(g, 'Our Day.', 110, 990, t, { size: 130, from: 0.1, to: 1.05 }); words(g, 'Tell your day, and choose who may hear it.', 1810, 984, t, { size: 40, font: TEXT, weight: 500, align: 'right', colour: C.mint, from: 0.25, to: 1.05 });
      callout(g, see, spot('hears', 'private'), t, 2.4, 4.4, 'Nobody else knows', 'not even that the story exists', 1290, 560);
      hand(g, see, t, [[0.8, [900, 760]], [1.8, h('maa')], [3.5, h('save')]], 4.3);
    }
    if (b <= 0) return;
    g.save(); g.beginPath(); g.arc(560, 800, b * 2200, 0, TAU); g.clip();
    const [, ay] = d('ask'), see = view(g, 'today', t, [[4, 0, 750, 440, 1500], [6.1, 2.8, 735, 520, 1470], [9, 1.3, 735, ay - 130, 1430], [11, 3, 735, ay - 110, 1380]]);
    head(g, 'Play all.', 'Every voice from today,\none after another.', 1385, 400, t, { size: 118, from: 5.1, to: 8.8 });
    const n = Math.min(2, Math.floor((t - 5.8) / 1.3)), heard = seg(t, 5.9, 6.3) * (1 - seg(t, 8.7, 9.1));
    if (n >= 0 && heard > 0) { const who = (['Ananya', 'Kabir', 'Rohan'] as Name[]); g.save(); g.globalAlpha = heard; voice(g, 1392, 700, 440, 150, FACES[who[n]!].voice, { seed: n + 2, live: t }); who.forEach((name, i) => at(g, 1446 + i * 165, 880, () => face(g, name, 0, 0, 54, i === n ? C.leaf : '#2b4a63'), { scale: i === n ? 1 + 0.2 * spring(seg(t, 5.8 + i * 1.3, 6.6 + i * 1.3)) : 1 })); g.restore(); }
    head(g, 'Ask the\nright thing.', 'One gentle question,\nready for dinner.', 1400, 330, t, { size: 92, from: 9.9 });
    callout(g, see, spot('today', 'said'), t, 11.2, 99, 'Made only from his words', 'the app never invents a reason', 760, 930);
    hand(g, see, t, [[5.1, [700, 700]], [5.8, d('play')]], 6.8);
    g.restore();
  },
  small(g, t, time) {
    fill(g, C.ivory);
    words(g, 'And all the small things.', 110, 170, t, { size: 104, colour: C.ink, from: 0.2 });
    const tiles: [string, string, string, string, (c: string, u: number) => void][] = [
      ['Private links', 'and your own password', C.green, C.mint, (c) => lock(g, 0, 8, 2.6, c)],
      ['Nothing is lost', 'an unsaved story stays on your phone', C.steel, C.sky, (c, u) => { g.strokeStyle = c; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 42, -0.6, -0.6 + 5 * out(seg(u, 0.2, 1.2))); g.stroke(); line(g, [[14, -34], [36, -26], [44, -50]], c, 11); }],
      ['Pause any time', 'it stays one recording', C.gold, '#4a3205', (c) => { const s = Math.sin(time * 4) * 6; box(g, -34, -42 - s, 24, 84 + s * 2, 8, c); box(g, 10, -42 + s, 24, 84 - s * 2, 8, c); }],
      ['Speak your language', '23 to choose from', '#5b4a78', '#dccdf2', (c) => { plain(g, 'अ', -18, 26, 200, { size: 92, align: 'center', colour: c }); plain(g, 'A', 70, 26, 200, { size: 92, align: 'center', colour: c }); }],
      ['Any number of people', 'two, or the whole family', '#cfe0ea', C.ink, () => (['Nani', 'Rohan', 'Ananya', 'Papa'] as Name[]).forEach((n, i) => at(g, 0, 0, () => face(g, n, -24 + i * 48, 0, 34, '#cfe0ea'), {}))],
      ['Take a line back', 'or delete your story', '#e9b7b0', '#54201a', (c, u) => { const k = out(seg(u, 0.2, 1)); line(g, [[44, 34], [44, 4], [30, -14], [-40, -14]].reverse() as [number, number][], c, 11, k); line(g, [[-14, -42], [-42, -14], [-14, 14]], c, 11, k); }],
      ['Share your card', 'only if you want to', C.leaf, '#0d2419', (c) => { [[-34, 0], [32, -34], [32, 34]].forEach(([x, y]) => { line(g, [[-34, 0], [x!, y!]], c, 8); dot(g, x!, y!, 16, c); }); }],
      ['Any memory', 'a trip, a joke, a goodbye', '#20344a', C.lit, (c) => { for (let i = 0; i < 3; i++) star(g, -24 + i * 48, i % 2 ? -14 : 12, 30 + 5 * Math.sin(time * 3 + i * 2), c, time * 0.4 + i); }],
    ];
    tiles.forEach(([name, about, back, front, sign], i) => {
      const from = 0.75 + i * 0.6, k = spring(seg(t, from, from + 1)), x = 110 + (i % 4) * 430 + 205, y = 440 + Math.floor(i / 4) * 390;
      const all = 1 + 0.03 * Math.sin(clamp((t - 6.2 - i * 0.12) / 0.4) * Math.PI);
      at(g, x, y, () => { box(g, -205, -180, 410, 360, 34, back, 22); at(g, -110, -78, () => sign(front, t - from)); plain(g, name, -170, 58, 370, { size: 37, colour: front, track: -0.035, lead: 1.1 }); plain(g, about, -170, 104, 350, { size: 27, weight: 500, font: TEXT, colour: front }); }, { scale: k * all, turn: (1 - k) * (i % 2 ? 0.3 : -0.3) });
    });
  },
  nevers(g, t, time) {
    const n = Math.min(3, Math.floor(t / 3.6)), u = t - n * 3.6;
    const all = [['an AI voice.', 'Every play button plays the real recording.', C.leaf, '#0d2419'], ['a changed word.', 'On a board, lines stay exactly as spoken.', C.ivory, C.ink], ['a wild guess.', 'If the app is not sure, it holds back.', C.gold, '#2b1d03'], ['the wrong ears.', 'The server checks who may hear every line.', '#8fb9dd', '#0e2236']] as const;
    const paint = (i: number, v: number) => {
      const [big, small, back, front] = all[i]!; fill(g, back);
      words(g, 'Never', 120, 480, v, { size: 330, colour: front, from: 0.08, track: -0.045 }); words(g, big, 128, 700, v, { size: 190, colour: front, from: 0.3, track: -0.04 }); words(g, small, 134, 830, v, { size: 50, weight: 600, font: TEXT, colour: front, from: 0.7, step: 0.03 });
      const k = spring(seg(v, 0.25, 1.3));
      at(g, 1500, 350, () => {
        if (i === 0) voice(g, -260, 0, 560, 330, front, { live: time, gap: 28 });
        if (i === 1) { g.font = `800 330px Georgia, serif`; g.fillStyle = front; g.textAlign = 'center'; g.letterSpacing = '0px'; g.fillText('“ ”', 0, 230); }
        if (i === 2) { g.font = `800 440px 'Red Hat Display Variable'`; g.fillStyle = front; g.textAlign = 'center'; g.letterSpacing = '0px'; g.fillText('?', 0, 160); line(g, [[-190, 190], [190, -190]], front, 34, out(seg(v, 1, 1.5))); }
        if (i === 3) lock(g, 0, 20, 8.5, front);
      }, { scale: k, turn: (1 - k) * 0.4 + Math.sin(time * 1.4) * 0.025 });
    };
    const into = both(seg(u, 0, 0.45));
    if (n && into < 1) { paint(n - 1, 3.6 + u); g.save(); g.beginPath(); const x = W + 400 - into * (W + 800); g.moveTo(x, 0); g.lineTo(W + 900, 0); g.lineTo(W + 900, H); g.lineTo(x - 300, H); g.clip(); paint(n, u); g.restore(); } else paint(n, u);
  },
  end(g, t, time) {
    city(g, mix(16.1, 18, both(seg(t, 0, 3.6))), time);
    words(g, 'Some voices\nare worth keeping.', W / 2, 220, t, { size: 140, align: 'center', from: 0.9, to: 4.9 });
    const k = seg(t, 5.3, 6.1); g.fillStyle = C.deep; g.globalAlpha = k * 0.74; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    if (t > 5.6) { glow(g, W / 2, 330, 600, C.leaf, 0.25 * seg(t, 5.6, 6.5)); logoMark(g, W / 2, 330, 9.5, t - 5.7); }
    words(g, 'Do Yaadein', W / 2, 640, t, { size: 200, align: 'center', from: 6, step: 0.12 }); words(g, 'Their voice. Your memory. One postcard.', W / 2, 745, t, { size: 52, weight: 500, font: TEXT, align: 'center', colour: C.ivory, from: 6.7 });
    g.fillStyle = '#000'; g.globalAlpha = seg(t, 11.1, 12); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  },
};

function phone(g: G, x: number, y: number, w: number, h: number, turn: number, screen: () => void) {
  at(g, x, y, () => { box(g, -w / 2, -h / 2, w, h, 52, '#0a121c', 50); box(g, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 42, '#1b2c3d'); box(g, -46, -h / 2 + 26, 92, 20, 10, '#0a121c'); screen(); }, { turn });
}
function lock(g: G, x: number, y: number, s: number, colour: string) {
  at(g, x, y, () => { g.strokeStyle = colour; g.lineWidth = 5; g.beginPath(); g.moveTo(-10, -2); g.lineTo(-10, -11); g.arc(0, -11, 10, Math.PI, 0); g.lineTo(10, -2); g.stroke(); box(g, -17, -3, 34, 26, 6, colour); }, { scale: s });
}
function star(g: G, x: number, y: number, r: number, colour: string, turn: number) {
  at(g, x, y, () => { g.fillStyle = colour; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, q = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); }, { turn });
}
function cursor(g: G, x: number, y: number, alpha: number) {
  at(g, x, y, () => { g.shadowColor = '#0008'; g.shadowBlur = 14; g.fillStyle = '#fff'; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); [[0, 0], [0, 50], [13, 39], [22, 60], [32, 56], [23, 36], [40, 35]].forEach(([a, b]) => g.lineTo(a!, b!)); g.closePath(); g.fill(); g.stroke(); }, { alpha, scale: 1.1 });
}

/** How a scene takes over from the one before. Scenes in the city simply go on. */
type Way = { kind: 'cut' } | { kind: 'iris'; x: number; y: number } | { kind: 'rise' } | { kind: 'sweep'; bands: string[] };
const WAYS: Record<SceneId, Way> = {
  dark: { kind: 'cut' }, quotes: { kind: 'cut' }, sky: { kind: 'cut' }, logo: { kind: 'iris', x: 576, y: 432 }, ways: { kind: 'rise' }, alone: { kind: 'iris', x: 380, y: 515 }, paper: { kind: 'sweep', bands: [C.mint, C.sky] },
  proof: { kind: 'rise' }, missed: { kind: 'iris', x: 1625, y: 520 }, book: { kind: 'sweep', bands: ['#f6df8e', '#f3c3c1', '#b9d3e4'] }, photos: { kind: 'rise' }, languages: { kind: 'iris', x: W / 2, y: 640 }, board: { kind: 'sweep', bands: [C.leaf, C.steel] },
  work: { kind: 'rise' }, day: { kind: 'sweep', bands: [C.mint, C.leaf, C.steel] }, small: { kind: 'iris', x: 700, y: 800 }, nevers: { kind: 'rise' }, end: { kind: 'iris', x: 1500, y: 350 },
};
const LAST = 0.62;

export function frame(g: G, time: number, list: readonly { id: SceneId; from: number; to: number }[]) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  const n = Math.max(0, list.findLastIndex((s) => time >= s.from - (WAYS[s.id].kind === 'cut' ? 0 : LAST / 2))), now = list[n]!, way = WAYS[now.id], t = time - startOf(now.id), u = seg(t, -LAST / 2, LAST / 2);
  const show = (i: number) => { const s = list[i]!; g.save(); SCENES[s.id](g, Math.max(0, time - s.from), time); g.restore(); };
  if (way.kind === 'cut' || u >= 1) return show(n);
  show(n - 1);
  g.save(); g.beginPath();
  if (way.kind === 'iris') g.arc(way.x, way.y, 2250 * both(u) ** 1.2, 0, TAU);
  if (way.kind === 'rise') { const y = H * (1 - both(u)); g.fillStyle = '#0a121c'; g.globalAlpha = 0.5 * u; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.roundRect(0, y, W, H + 200, 80 * (1 - u)); }
  if (way.kind === 'sweep') {
    const edge = (lag: number) => { const x = -500 + (W + 1000) * both(clamp(u * 1.35 - lag)); g.beginPath(); g.moveTo(-600, 0); g.lineTo(x, 0); g.lineTo(x - 320, H); g.lineTo(-600, H); g.closePath(); };
    way.bands.forEach((c, i) => { edge(i * 0.09); g.fillStyle = c; g.fill(); }); edge(way.bands.length * 0.09);
  }
  g.clip(); show(n); g.restore();
}
