/** What is seen in each scene. `t` is seconds since the scene began. All people, words and pictures are made up. */
import boat from '../src/data/media/houseboat.svg';
import train from '../src/data/media/station.svg';
import hills from '../src/data/media/tea-hills.svg';
import { draw, readInk } from '../src/tale/draw.ts';
import { at, both, box, C, chip, clamp, dice, dot, face, FACES, fill, glow, HAND, head, line, mix, out, plain, play, seg, spring, stars, TAU, TEXT, voice, words, type G, type Name } from './kit.ts';
import { H, startOf, W, type SceneId } from './timing.ts';

let ink: ReturnType<typeof readInk>;
const pictures: HTMLImageElement[] = [];
let home: HTMLCanvasElement;
export async function load(el: Element) {
  ink = readInk(el);
  for (const src of [hills, boat, train]) { const i = new Image(); i.src = src; await i.decode(); pictures.push(i); }
  // The family's own house as a photo.
  home = document.createElement('canvas'); home.width = 900; home.height = 640;
  draw(home.getContext('2d')!, { W: 900, H: 640, s: 17.9, time: 3, ink });
}
const city = (g: G, s: number, time: number) => { draw(g, { W, H, s, time, ink }); g.setTransform(1, 0, 0, 1, 0, 0); };
function photo(g: G, n: number, x: number, y: number, w: number, h: number) {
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
  paper(g, t, time) {
    fill(g, '#33506a'); glow(g, 300, 100, 900, '#7fb4d6', 0.25);
    const k = out(seg(t, 0, 0.9));
    at(g, 1220, 560 + (1 - k) * 900, () => {
      box(g, -580, -470, 1160, 1100, 10, C.paper, 50); for (let i = 0; i < 9; i++) line(g, [[-580, -250 + i * 96], [580, -250 + i * 96]], '#c9d8e2', 2); line(g, [[-460, -470], [-460, 640]], '#b5d3c3', 3);
      box(g, -110, -496, 220, 50, 3, '#b4d4c3d8');
      face(g, 'Meera', -380, -370, 42); plain(g, 'Meera', -318, -354, 400, { size: 42 });
      const all = 'We went up to the roof and counted the stars. Then somebody began to sing downstairs.'.split(' '), told = t < 5 ? (t - 0.9) / 0.27 : 40;
      let x = -420, y = -168, px = -420, py = -168; g.save(); g.font = `600 53px ${HAND}`; g.fillStyle = '#27407a';
      all.forEach((w, i) => {
        const ww = g.measureText(`${w} `).width; if (x + ww > 560) { x = -420; y += 96; }
        const u = clamp(told - i); if (u > 0) { g.save(); g.beginPath(); g.rect(x - 8, y - 80, (ww + 8) * u, 120); g.clip(); g.fillText(w, x, y); g.restore(); px = x + ww * u; py = y; }
        x += ww;
      }); g.restore();
      if (t > 0.8 && t < 5.4) at(g, px, py - 4 + Math.sin(time * 26) * 7, () => { g.fillStyle = C.green; g.beginPath(); g.moveTo(0, 0); g.lineTo(26, -44); g.lineTo(158, -236); g.lineTo(196, -212); g.lineTo(58, -24); g.closePath(); g.fill(); g.fillStyle = '#aebac0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(24, -42); g.lineTo(56, -22); g.closePath(); g.fill(); }, { alpha: 1 - seg(t, 5, 5.4) });
      // Saathi and the question
      const s = spring(seg(t, 5.1, 6.1));
      at(g, -330, 330, () => orb(g, 0, 0, 92, time), { scale: s });
      at(g, -200, 330, () => { box(g, 0, -72, 670, 144, 34, '#dcebe2'); g.fillStyle = '#dcebe2'; g.beginPath(); g.moveTo(8, -20); g.lineTo(-34, 6); g.lineTo(8, 26); g.fill(); plain(g, 'What were they singing?', 48, 19, 700, { size: 50, colour: '#1f4a38', track: -0.03 }); }, { scale: spring(seg(t, 5.5, 6.5)) });
    }, { turn: 0.012 });
    head(g, 'Just\nspeak.', 'Your words appear\nas you say them.', 90, 400, t, { size: 150, to: 4.7 });
    head(g, 'Saathi\nasks.', 'Go quiet, and one gentle\nquestion helps you on.', 90, 400, t, { size: 150, from: 5.2 });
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
    fill(g, C.indigo);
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
    fill(g, C.cork); for (let i = 0; i < 900; i++) { g.globalAlpha = 0.25; dot(g, dice(i, 1) * W, dice(i, 2) * H, 2 + dice(i, 3) * 5, i % 2 ? '#8f6033' : '#ddb27e'); } g.globalAlpha = 1;
    g.strokeStyle = C.wood; g.lineWidth = 56; g.strokeRect(0, 0, W, H); g.strokeStyle = '#cf9a62'; g.lineWidth = 6; g.strokeRect(28, 28, W - 56, H - 56);
    words(g, 'See what you missed.', 120, 210, t, { size: 124, colour: '#2b1a0c', from: 5.1, to: 8 }); words(g, 'Every version stays.', 120, 210, t, { size: 124, colour: '#2b1a0c', from: 8.3 });
    if (t > 7) { const u = out(seg(t, 7, 7.7)); g.strokeStyle = '#a83226'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 40 * u; i++) { const x = mix(460, 1370, i / 40), y = mix(420, 440, i / 40) + Math.sin((i / 40) * Math.PI) * 90; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    note(g, 460, 520, 600, 300, '#f6df8e', -0.03, seg(t, 5.5, 6.2), '#d23f33', () => { chip(g, 'Kabir', -262, -88, 32, '#2b221b'); plain(g, 'Someone was singing. I never found out who.', -262, 5, 520, { size: 44, weight: 600, colour: '#2b221b', track: -0.02 }); });
    note(g, 1370, 520, 700, 330, '#fdf9ee', 0.025, seg(t, 6.6, 7.3), '#3f9257', () => { chip(g, 'Nani', -312, -105, 32, '#2b221b'); plain(g, 'That was your Nana. He only sang when he thought nobody could hear.', -312, -12, 600, { size: 44, weight: 600, colour: '#2b221b', track: -0.02 }); play(g, 286, -104, 32, C.green, '#fff', seg(t, 7, 11)); });
    note(g, 620, 875, 480, 200, '#b9d3e4', 0.02, seg(t, 8.6, 9.2), '#e9b22f', () => { chip(g, 'Papa', -200, -40, 28, '#2b221b'); plain(g, '“It was nine o’clock.”', -200, 48, 460, { size: 40, weight: 600, colour: '#2b221b', track: -0.02 }); });
    note(g, 1250, 875, 480, 200, '#f3c3c1', -0.02, seg(t, 8.9, 9.5), '#2f6fb8', () => { chip(g, 'Meera', -200, -40, 28, '#2b221b'); plain(g, '“No, it was past ten.”', -200, 48, 460, { size: 40, weight: 600, colour: '#2b221b', track: -0.02 }); });
    g.restore();
  },
  book(g, t, time) {
    fill(g, '#23305a'); glow(g, 1250, 540, 1000, '#7f8fd6', 0.25); stars(g, t, 60, 0.35);
    head(g, 'It becomes\na postcard.', 'A scrapbook of your story,\nwith real voices inside.', 100, 420, t, { size: 104, to: 5.6 });
    head(g, 'Keep it\nforever.', 'Save every postcard as a PDF.', 100, 420, t, { size: 124, from: 6.1 });
    const k = spring(seg(t, 0.1, 1.2)), open = both(seg(t, 1.3, 2.3)), pw = 480, ph = 680, cx = mix(1330 - pw / 2, 1330, open), top = 200 + (1 - k) * 1000;
    const pages: ((x: number) => void)[] = [
      (x) => { box(g, x, top, pw, ph, 8, C.green); g.fillStyle = '#ffffff14'; for (let i = 0; i < 8; i++) g.fillRect(x + i * 64, top, 20, ph); print(g, 3, x + pw / 2, top + 280, 360, -0.03, { tape: C.gold }); plain(g, 'The night the lights went out', x + pw / 2, top + 535, 420, { size: 44, align: 'center', colour: C.paper, lead: 1.1, track: -0.03 }); },
      (x) => { sheet(x, '#f7f3e8'); print(g, 0, x + 190, top + 170, 280, -0.05, { tape: C.leaf }); print(g, 1, x + 300, top + 390, 280, 0.05, { tape: C.rose }); plain(g, 'Up on the roof', x + 50, top + 610, 400, { size: 38, font: HAND, weight: 600, colour: '#27407a' }); },
      (x) => { sheet(x, '#fbeeb4'); lineOf(x, 90, 'Meera', 'We counted stars from the roof.', seg(t, 2.6, 4)); lineOf(x, 290, 'Kabir', 'Someone was singing.', 0); lineOf(x, 470, 'Papa', 'A torch in my teeth!', 0); },
      (x) => { sheet(x, '#dfe9f1'); print(g, 2, x + 240, top + 200, 360, 0.03, { tape: C.gold }); plain(g, 'Nana’s song', x + 60, top + 430, 400, { size: 42, font: HAND, weight: 600, colour: '#a5372a' }); lineOf(x, 480, 'Nani', 'He thought nobody could hear.', seg(t, 4.9, 8)); },
      (x) => { sheet(x, '#f7f3e8'); print(g, 3, x + 240, top + 210, 350, -0.03, { tape: C.leaf }); for (let i = 0; i < 5; i++) star(g, x + 80 + i * 80, top + 480 + (i % 2) * 40, 26, [C.gold, C.leaf, C.sky][i % 3]!, i); plain(g, 'Two hundred and one', x + 60, top + 620, 420, { size: 35, font: HAND, weight: 600, colour: '#27407a' }); },
    ];
    const sheet = (x: number, colour: string) => box(g, x, top, pw, ph, 8, colour);
    const lineOf = (x: number, y: number, n: Name, text: string, part: number) => { chip(g, n, x + 46, top + y, 26, C.ink); play(g, x + pw - 70, top + y, 26, C.green, C.paper, part); plain(g, text, x + 46, top + y + 76, 390, { size: 35, weight: 600, colour: C.ink, lead: 1.2, track: -0.02 }); };
    const turn2 = both(seg(t, 3.8, 4.8)), float = Math.sin(time) * 6;
    g.save(); g.translate(0, float); g.shadowColor = '#0008'; g.shadowBlur = 60; g.fillStyle = '#111a38'; g.fillRect(cx - (open > 0.5 ? pw : 0), top + 14, open > 0.5 ? pw * 2 : pw, ph); g.shadowBlur = 0;
    const half = (u: number, right: () => void, left: () => void) => { // one leaf that turns over the middle
      const front = u < 0.5, w = Math.abs(Math.cos(u * Math.PI)); g.save(); g.translate(cx, 0); g.transform(front ? w : w, (front ? -1 : 1) * Math.sin(u * Math.PI) * 0.16, 0, 1, 0, 0); g.translate(-cx, 0); if (front) right(); else left(); g.fillStyle = `rgba(20,20,50,${Math.sin(u * Math.PI) * 0.35})`; g.fillRect(front ? cx : cx - pw, top, pw, ph); g.restore();
    };
    if (open > 0) pages[turn2 > 0 ? 4 : 2]!(cx);
    if (open >= 1) pages[1]!(cx - pw);
    if (open < 1) half(open, () => pages[0]!(cx), () => pages[1]!(cx - pw)); else if (turn2 < 1) { if (turn2 > 0 || t < 3.9) half(turn2, () => pages[2]!(cx), () => pages[3]!(cx - pw)); } else pages[3]!(cx - pw);
    if (open > 0.5) { const s = g.createLinearGradient(cx - 50, 0, cx + 50, 0); s.addColorStop(0, '#0000'); s.addColorStop(0.5, '#0004'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(cx - 50, top, 100, ph); }
    g.restore();
    const d = spring(seg(t, 6.5, 7.4)); at(g, 270, 720, () => { box(g, -170, -44, 340, 88, 44, C.leaf, 24); line(g, [[-108, -18], [-108, 12]], '#0d1b14', 6); line(g, [[-122, 0], [-108, 14], [-94, 0]], '#0d1b14', 6); line(g, [[-126, 24], [-90, 24]], '#0d1b14', 6); plain(g, 'Download', -62, 14, 300, { size: 40, weight: 700, font: TEXT, colour: '#0d1b14' }); }, { scale: d * (1 - 0.08 * Math.sin(seg(t, 7.9, 8.2) * Math.PI)) });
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
  languages(g, t, time) {
    fill(g, C.green); glow(g, W / 2, 560, 1100, '#a6d8b9', 0.22);
    words(g, 'Read it in 23 languages.', W / 2, 200, t, { size: 118, align: 'center', from: 0.15 });
    const said = [['English', 'We counted stars from the roof.'], ['हिन्दी', 'हमने छत से तारे गिने।'], ['বাংলা', 'আমরা ছাদ থেকে তারা গুনেছিলাম।'], ['ગુજરાતી', 'અમે છત પરથી તારા ગણ્યા.'], ['मराठी', 'आम्ही छतावरून तारे मोजले.']];
    const slide = said.reduce((n, _, i) => n + (i ? out(seg(t, 0.3 + i * 1.2, 0.8 + i * 1.2)) : 0), 0);
    said.forEach(([name, text], i) => {
      words(g, text!, W / 2, 560, t, { size: 104, align: 'center', from: i ? 0.35 + i * 1.2 : 0.4, to: i < 4 ? 1.3 + i * 1.2 : 99, colour: C.flame, track: i ? 0 : -0.028, step: 0.03 });
      const x = W / 2 + (i - slide) * 300, near = 1 - clamp(Math.abs(i - slide)); g.globalAlpha = clamp(1.15 - Math.abs(i - slide) * 0.32) * seg(t, 0.4, 0.9); box(g, x - 130, 320, 260, 76, 38, near > 0.5 ? C.ivory : '#ffffff24'); plain(g, name!, x, 372, 300, { size: 38, weight: 700, font: TEXT, align: 'center', colour: near > 0.5 ? C.ink : C.ivory }); g.globalAlpha = 1;
    });
    const k = out(seg(t, 0.8, 1.6)); at(g, W / 2, 790 + (1 - k) * 400, () => { box(g, -560, -85, 1120, 170, 85, '#123a2a', 30); face(g, 'Meera', -470, 0, 58, C.mint); voice(g, -380, 0, 760, 96, C.mint, { seed: 2, live: time, gap: 12 }); play(g, 470, 0, 46, C.leaf, '#0d1b14', (t / 7.2) % 1); });
    words(g, 'Only the words change. Never the voice.', W / 2, 980, t, { size: 46, weight: 600, font: TEXT, align: 'center', colour: '#cfe6d8', from: 1.5 });
  },
  board(g, t, time) {
    fill(g, '#1d3a56'); glow(g, 500, 600, 900, '#5c8fc4', 0.25);
    head(g, 'Speak once about everyone.', 'A board sorts one recording into private cards.', 110, 190, t, { size: 112, to: 5.4 });
    head(g, 'When unsure, it holds back.', 'Nobody gets a line until its speaker chooses.', 110, 190, t, { size: 112, from: 5.8, to: 9.3 });
    head(g, 'Each hears only their part.', 'And nobody learns what the others received.', 110, 190, t, { size: 112, from: 9.7 });
    face(g, 'Maa', 190, 440, 62, C.gold); plain(g, 'Maa', 280, 430, 300, { size: 40, colour: C.ivory }); voice(g, 282, 468, 260, 40, C.gold, { live: t < 3.4 ? time : -1 });
    const people: Name[] = ['Meera', 'Kabir', 'Rohan'], lines = [['Your calls make my week.', 0], ['Thank you for the radio.', 1], ['You never forget a birthday.', 2], ['You always make me laugh.', 1]] as const;
    people.forEach((n, i) => { const k = spring(seg(t, 0.8 + i * 0.15, 1.8 + i * 0.15)), y = 420 + i * 220, mine = lines.filter((_, j) => lines[j]![1] === i && landed(j) >= 1).length; at(g, 1480 + (1 - k) * 700, y, () => { box(g, -300, -95, 640, 190, 28, mine ? C.paper : '#2b4a63', mine ? 30 : 0); face(g, n, -216, 0, 54, FACES[n].voice); if (!mine) plain(g, n, -136, 14, 300, { size: 42, colour: C.ivory }); else lines.forEach(([text, w], j) => { if (w === i && landed(j) >= 1) plain(g, text, -136, (i === 1 && landed(3) >= 1 ? (j === 3 ? 52 : -24) : 14), 480, { size: 35, weight: 700, colour: C.ink, track: -0.02 }); }); if (mine) { const p = 1 - seg(t, 4.4 + i * 0.2, 5.4 + i * 0.2); if (p > 0 && p < 1) { g.strokeStyle = C.gold; g.globalAlpha = p; g.lineWidth = 6; g.beginPath(); g.roundRect(-300 - 40 * (1 - p), -95 - 40 * (1 - p), 640 + 80 * (1 - p), 190 + 80 * (1 - p), 40); g.stroke(); g.globalAlpha = 1; } } }); });
    function landed(j: number) { return seg(t, j < 3 ? 3.5 + j * 0.3 : 8.9, j < 3 ? 4.4 + j * 0.3 : 9.7); }
    lines.forEach(([text, w], j) => {
      const k = out(seg(t, 0.8 + j * 0.4, 1.5 + j * 0.4)), fly = both(landed(j)); if (k <= 0 || fly >= 1) return;
      const held = j === 3 ? seg(t, 5.7, 6.2) : 0, y0 = mix(560 + j * 112, 640, held), x = mix(-700 + k * 820, 1180, fly), y = mix(y0, 420 + w * 220 - 45, fly) + Math.sin(fly * Math.PI) * 40, colour = j === 3 ? (held > 0 && t < 8.6 ? C.gold : C.ivory) : C.ivory;
      at(g, x, y, () => { box(g, 0, 0, 640, 90, 20, colour, 22); plain(g, text, 32, 58, 600, { size: 38, weight: 700, colour: C.ink, track: -0.02 }); if (held > 0) at(g, 620, 0, () => { dot(g, 0, 0, 38, '#8a5a12'); plain(g, '?', 0, 17, 60, { size: 50, align: 'center', colour: C.flame }); }, { scale: spring(held) * (1 - seg(t, 8.6, 8.8)) }); }, { turn: -0.08 * Math.sin(fly * Math.PI), scale: 1 - 0.15 * fly });
    });
    const ask = seg(t, 6.4, 7.2) * (1 - seg(t, 9, 9.4)); if (ask > 0) { g.globalAlpha = ask; plain(g, 'Maa, who is this for?', 122, 820, 700, { size: 42, weight: 600, font: TEXT, colour: C.ivory }); g.globalAlpha = 1; people.forEach((n, i) => at(g, 180 + i * 180, 920, () => { face(g, n, 0, 0, 58, i === 1 && t > 8.5 ? C.gold : '#ffffff40'); }, { scale: spring(seg(t, 6.6 + i * 0.12, 7.4 + i * 0.12)) * (i === 1 ? 1 + 0.18 * Math.sin(seg(t, 8.4, 8.8) * Math.PI) : 1), alpha: ask })); cursor(g, mix(900, 385, both(seg(t, 7.4, 8.3))), mix(1050, 940, both(seg(t, 7.4, 8.3))), ask); }
  },
  work(g, t) {
    fill(g, '#e6ebe9');
    head(g, 'At work, you\ncheck first.', 'The manager sees every line\nbefore anything is sent.', 110, 400, t, { size: 112, colour: C.ink, soft: C.soft });
    const k = out(seg(t, 0.2, 1)), sent = seg(t, 3.8, 4.8);
    at(g, 1330, 560 + (1 - k) * 900, () => {
      box(g, -430, -400, 860, 800, 34, '#ffffff', 50); plain(g, 'June feedback', -370, -305, 600, { size: 46, colour: C.ink, track: -0.03 });
      (['Ananya', 'Rohan', 'Kabir', 'Meera'] as Name[]).forEach((n, i) => { const y = -205 + i * 112, c = spring(seg(t, 0.85 + i * 0.45, 1.5 + i * 0.45)); line(g, [[-370, y + 56], [370, y + 56]], '#dfe5e8', 2); face(g, n, -330, y, 34); plain(g, ['Your demo won the room.', 'Clear notes, every week.', 'You calmed a hard call.', 'You trained two of us.'][i]!, -270, y + 13, 600, { size: 34, weight: 600, colour: C.ink, font: TEXT }); at(g, 340, y, () => { dot(g, 0, 0, 27, C.leaf); line(g, [[-11, 1], [-3, 10], [12, -9]], '#fff', 6); }, { scale: c }); });
      const press = 1 - 0.07 * Math.sin(seg(t, 3.4, 3.8) * Math.PI); at(g, 0, 305, () => { box(g, -370, -48, 740, 96, 48, sent > 0 ? C.leaf : C.green, 16); plain(g, sent > 0 ? 'Sent' : 'Send all', 0, 15, 500, { size: 42, align: 'center', weight: 700, font: TEXT, colour: sent > 0 ? '#0d1b14' : C.ivory }); }, { scale: spring(seg(t, 2.6, 3.3)) * press });
      cursor(g, mix(520, 120, both(seg(t, 2.5, 3.4))), mix(520, 320, both(seg(t, 2.5, 3.4))), seg(t, 2.4, 2.7) * (1 - seg(t, 4.2, 4.6)));
      for (let i = 0; i < 4; i++) { const u = seg(t, 3.75 + i * 0.12, 5.1 + i * 0.12); if (u > 0 && u < 1) at(g, mix(0, [-1500, -500, 500, 900][i]!, u), 305 - Math.sin(u * 2) * (700 + i * 110), () => { box(g, -60, -40, 120, 80, 8, C.gold, 20); line(g, [[-60, -40], [0, 8], [60, -40]], C.ink, 5); }, { turn: u * (i - 1.5) }); }
    });
  },
  day(g, t, time) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2a2450'); sky.addColorStop(0.6, '#5b4a78'); sky.addColorStop(1, '#a5768a'); fill(g, sky); stars(g, t, 110, 0.6);
    const b = both(seg(t, 4.6, 5.5)), c = both(seg(t, 9.4, 10.3));
    head(g, 'Our Day.', 'Tell your day, and choose\nwho may hear it.', 110, 400, t, { size: 160, to: 4.5 });
    head(g, 'Play all.', 'Every voice from today,\none after another.', 110, 400, t, { size: 160, from: 5, to: 9.3 });
    head(g, 'Ask the\nright thing.', 'One question, made only\nfrom what was said.', 110, 400, t, { size: 124, from: 9.8 });
    if (b < 1) phone(g, 1360, 560 + (1 - spring(seg(t, 0.2, 1.3))) * 1100 - b * 1300, 520, 880, 0.02, () => {
      face(g, 'Rohan', 0, -285, 62, FACES.Rohan.voice); voice(g, -150, -170, 300, 70, C.leaf, { live: t < 1.6 ? time : -1, gap: 11 }); plain(g, 'Who can hear this?', 0, -70, 460, { size: 40, align: 'center', colour: C.ivory, track: -0.03 });
      (['Maa', 'Ananya', 'Papa'] as Name[]).forEach((n, i) => { const y = 5 + i * 105, on = i === 0 && t > 2.4; box(g, -215, y - 44, 430, 88, 22, on ? C.leaf : '#ffffff18'); face(g, n, -162, y, 30); plain(g, n, -112, y + 12, 300, { size: 34, weight: 700, font: TEXT, colour: on ? '#0d1b14' : C.ivory }); if (on) at(g, 168, y, () => line(g, [[-13, 1], [-4, 11], [14, -10]], '#0d1b14', 7), { scale: spring(seg(t, 2.4, 3)) }); });
      at(g, 0, 350, () => { lock(g, -170, 0, 1.1, C.gold); plain(g, 'Nobody else knows.', -128, 12, 400, { size: 33, weight: 600, font: TEXT, colour: C.gold }); }, { scale: spring(seg(t, 3, 3.8)) });
    });
    if (b > 0 && c < 1) at(g, 1340, 560 + (1 - b) * 1100 - c * 1300, () => {
      box(g, -430, -370, 860, 740, 40, C.paper, 50); plain(g, 'Today', -365, -275, 400, { size: 54, colour: C.ink, track: -0.03 }); play(g, 335, -290, 46, C.green, C.paper);
      ([['Ananya', 'The class play'], ['Rohan', 'The last-minute goal'], ['Kabir', 'A new friend']] as [Name, string][]).forEach(([n, s], i) => { const y = -120 + i * 170, u = seg(t, 5.6 + i * 1.4, 7 + i * 1.4), on = u > 0 && u < 1; box(g, -385, y - 72, 770, 144, 26, on ? '#d5ebd9' : '#ece6d8'); face(g, n, -310, y, 46 + (on ? 4 : 0), on ? C.leaf : undefined); plain(g, s, -235, y - 12, 500, { size: 38, colour: C.ink, track: -0.03 }); voice(g, -235, y + 32, 560, 42, C.green, { seed: i + 3, done: u, rest: '#bcc9c2', gap: 11, live: on ? time : -1 }); });
    });
    if (c > 0) { at(g, 1340, 400 + (1 - c) * 1000, () => { box(g, -470, -120, 940, 230, 34, C.paper, 44); face(g, 'Rohan', -380, -5, 56, C.leaf); plain(g, '“I scored in the very last minute.”', -290, 12, 720, { size: 46, weight: 700, colour: C.ink, lead: 1.2, track: -0.025 }); }); const k = spring(seg(t, 10.8, 11.8)); at(g, 1390, 730, () => { box(g, -420, -110, 840, 220, 34, C.gold, 44); plain(g, 'Ask Rohan', -365, -38, 400, { size: 34, weight: 600, font: TEXT, colour: '#5a3d06' }); plain(g, 'What happened in that last minute?', -365, 22, 760, { size: 48, weight: 800, colour: '#2b1d03', lead: 1.15, track: -0.03 }); }, { scale: k }); if (k > 0) line(g, [[1000, 512], [1000, 730]], C.gold, 6, out(seg(t, 10.5, 11))); }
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
/** Saathi: a ball of dots that breathes with the voice. */
function orb(g: G, x: number, y: number, r: number, time: number) {
  for (let i = 0; i < 260; i++) {
    const v = 1 - (2 * (i + 0.5)) / 260, a = i * 2.39996 + time * 0.8, ring = Math.sqrt(1 - v * v), wave = 1 + 0.13 * Math.sin(v * 7 + time * 3.2) * Math.sin(a * 2), z = Math.sin(a) * ring;
    g.globalAlpha = 0.3 + 0.7 * (z + 1) / 2; dot(g, x + Math.cos(a) * ring * r * wave, y + v * r * wave, 2 + (z + 1) * 1.7, v > 0 ? '#3b8262' : '#35597a');
  }
  g.globalAlpha = 1;
}
function note(g: G, x: number, y: number, w: number, h: number, colour: string, turn: number, u: number, pin: string, paint: () => void) {
  const k = out(u); at(g, x, y - (1 - k) * 60, () => { box(g, -w / 2, -h / 2, w, h, 4, colour, 30); paint(); dot(g, 3, -h / 2 + 7, 15, '#0003'); dot(g, 0, -h / 2 + 2, 15, pin); dot(g, -5, -h / 2 - 3, 5, '#fff8'); }, { turn: turn + (1 - k) * 0.12, scale: 1.35 - 0.35 * k, alpha: seg(u, 0, 0.3) });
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
  proof: { kind: 'rise' }, missed: { kind: 'iris', x: 1625, y: 520 }, book: { kind: 'sweep', bands: ['#f6df8e', '#f3c3c1', '#b9d3e4'] }, photos: { kind: 'rise' }, languages: { kind: 'iris', x: W / 2, y: 640 }, board: { kind: 'sweep', bands: [C.mint, C.gold] },
  work: { kind: 'rise' }, day: { kind: 'sweep', bands: [C.gold, C.rose, '#5b4a78'] }, small: { kind: 'iris', x: 1390, y: 730 }, nevers: { kind: 'rise' }, end: { kind: 'iris', x: 1500, y: 350 },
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
