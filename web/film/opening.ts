/** The film's first scene: the problem. Photos are kept and voices are not, everyone knows only a part, and one day nobody can be asked. */
import { at, both, box, C, clamp, dice, dot, face, FACES, fill, glow, mix, out, seg, spring, stars, TAU, words, type G, type Name } from './kit.ts';
import { thread } from './finale.ts';
import { photo } from './scenes.ts';
import { H, W } from './timing.ts';

const COL = 560, ROW = 500;
/** A torn edge from the middle of a photo outwards. */
const tear = (x: number, y: number, seed: number) => Array.from({ length: 9 }, (_, i): [number, number] => { const u = i / 8, off = i % 8 ? (dice(i, seed) - 0.5) * 62 : 0; return [x * u + (y ? off : 0), y * u + (x ? off : 0)]; });
const PW = 1080, PH = 700, up = tear(0, -PH / 2, 3), right = tear(PW / 2, 0, 5), down = tear(0, PH / 2, 7), left = tear(-PW / 2, 0, 9);
const PIECES: { who: Name; edge: [number, number][]; x: number; y: number; go: [number, number]; turn: number }[] = [
  { who: 'Nani', edge: [...up, [-PW / 2, -PH / 2], ...[...left].reverse()], x: -290, y: -170, go: [-330, -108], turn: -0.13 }, { who: 'Papa', edge: [...right, [PW / 2, -PH / 2], ...[...up].reverse()], x: 290, y: -170, go: [330, -112], turn: 0.11 },
  { who: 'Kabir', edge: [...down, [PW / 2, PH / 2], ...[...right].reverse()], x: 290, y: 175, go: [350, 100], turn: -0.1 }, { who: 'Meera', edge: [...left, [-PW / 2, PH / 2], ...[...down].reverse()], x: -290, y: 175, go: [-350, 104], turn: 0.12 },
];

export function problem(g: G, t: number, time: number) {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, C.deep); sky.addColorStop(1, '#152a3d'); fill(g, sky); stars(g, time, 120, 0.5 * (1 - seg(t, 12.4, 13.6)));

  // ---------- one photo, then thousands ----------
  if (t < 6.9) {
    const zoom = mix(mix(1.5, 1.62, seg(t, 0, 2.2)), 0.2, both(seg(t, 2, 3.7))) * mix(1, 1.08, seg(t, 3.7, 6)), z = mix(zoom, 2.2, both(seg(t, 5.9, 6.8)) ** 1.6), mute = seg(t, 4.35, 5.1) * (1 - seg(t, 6.1, 6.7)), cy = mix(470, H / 2, seg(t, 2, 3.4)) - (H / 2 - 470) * seg(t, 6, 6.8);
    g.save(); g.translate(W / 2, cy); g.scale(z, z); g.rotate(-0.05 * seg(t, 2, 3.7) * (1 - seg(t, 5.9, 6.7)));
    for (let r = -7; r <= 7; r++) for (let c = -11; c <= 11; c++) {
      const n = (r + 7) * 23 + c + 11, first = !r && !c, x = first ? 0 : c * COL + (dice(n, 1) - 0.5) * 60, y = first ? 0 : r * ROW + (dice(n, 2) - 0.5) * 50; if (Math.abs(x) * z > W / 2 + 330 * z + 80 || Math.abs(y) * z > H / 2 + 260 * z + 80) continue;
      const d = Math.hypot(c, r * 0.9), quiet = seg(t, 4.3 + d * 0.05, 4.8 + d * 0.05);
      at(g, x, y, () => {
        const w = PW / 2.2, h = PH / 2.2; box(g, -w / 2 - 14, -h / 2 - 14, w + 28, h + 74, 5, C.paper, first ? 24 : 0); photo(g, first ? 3 : Math.floor(dice(n, 4) * 4), -w / 2, -h / 2, w, h);
        // The place for a voice. It moves for a moment and falls silent.
        if (t < 6.75) for (let i = 0; i < 17; i++) { const loud = 5 + 34 * Math.abs(Math.sin(time * 6 + i * 0.8 + n) * Math.sin(i * 0.4 + n)) * seg(t, 0.6, 1.2) * (1 - quiet); box(g, -128 + i * 15, h / 2 + 30 - loud / 2, 8, loud, 4, quiet > 0.8 ? `rgba(120,116,104,${0.7 * (1 - seg(t, 6.25, 6.75))})` : '#3b8262'); }
        if (!first && mute) { g.fillStyle = `rgba(10,18,28,${0.62 * mute * quiet})`; g.fillRect(-w / 2 - 15, -h / 2 - 15, w + 30, h + 76); }
      }, { turn: first ? 0 : (dice(n, 3) - 0.5) * 0.2, alpha: first ? 1 : 1 - seg(t, 6.2, 6.75) });
    }
    g.restore();
    const dim = seg(t, 2.3, 3.2) * (1 - seg(t, 5.9, 6.4)); if (dim > 0) { const s = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 1050); s.addColorStop(0, 'rgba(10,18,28,.9)'); s.addColorStop(0.5, 'rgba(10,18,28,.72)'); s.addColorStop(1, 'rgba(10,18,28,.28)'); g.globalAlpha = dim; g.fillStyle = s; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }
  const low = Math.max(1 - seg(t, 2, 2.6), seg(t, 7.2, 7.6)); if (low > 0) { const s = g.createLinearGradient(0, H, 0, H - 420); s.addColorStop(0, `rgba(10,18,28,${0.95 * low})`); s.addColorStop(1, 'rgba(10,18,28,0)'); g.fillStyle = s; g.fillRect(0, 0, W, H); }
  words(g, 'Every family has this problem.', W / 2, 985, t, { size: 96, align: 'center', from: 0.35, to: 1.95 });
  words(g, 'We keep thousands\nof photos.', W / 2, 500, t, { size: 150, align: 'center', from: 2.6, to: 4.15 });
  words(g, 'But not the voices.', W / 2, 580, t, { size: 160, align: 'center', colour: C.lit, from: 4.5, to: 5.95 });

  // ---------- the photo tears, and everyone keeps one part ----------
  if (t >= 6.9 && t < 11.2) {
    const rip = out(seg(t, 7.2, 8.3)), drift = seg(t, 7.2, 10.6), away = both(seg(t, 10.1, 11.1));
    if (t < 7.45) { g.globalAlpha = 1 - seg(t, 7.2, 7.45); box(g, W / 2 - PW / 2 - 31, 470 - PH / 2 - 31, PW + 62, PH + 163, 11, C.paper); g.globalAlpha = 1; }
    PIECES.forEach((p, i) => {
      const k = 0.5 * rip + 0.5 * drift, x = W / 2 + p.go[0] * (k * 0.92 + away * 2.6), y = 470 + p.go[1] * (k + away * 2.6) + Math.sin(time * 1.2 + i * 2) * 7 * rip;
      at(g, x, y, () => {
        g.lineJoin = 'round'; g.beginPath(); p.edge.forEach(([a, b]) => g.lineTo(a, b)); g.closePath();
        g.save(); g.shadowColor = '#000a'; g.shadowBlur = 34 * rip; g.strokeStyle = C.paper; g.lineWidth = 22 * seg(t, 6.95, 7.2) + 0.1; g.stroke(); g.restore();
        g.save(); g.clip(); photo(g, 3, -PW / 2, -PH / 2, PW, PH); g.fillStyle = `rgba(10,18,28,${0.25 * rip})`; g.fillRect(-PW / 2, -PH / 2, PW, PH); g.restore();
        at(g, p.x, p.y, () => face(g, p.who, 0, 0, 78, FACES[p.who].voice), { scale: spring(seg(t, 7.7 + i * 0.13, 8.5 + i * 0.13)) });
      }, { scale: mix(1, 0.8, rip), turn: p.turn * (0.6 * rip + 0.4 * drift + away * 2), alpha: 1 - away });
    });
    const flash = 1 - seg(t, 7.2, 7.7); if (t > 7.2 && flash > 0) glow(g, W / 2, 470, 800, C.ivory, 0.6 * flash);
  }
  words(g, 'Each person knows only a part.', W / 2, 985, t, { size: 96, align: 'center', from: 7.35, to: 8.75 });
  words(g, 'Nobody hears the whole story.', W / 2, 985, t, { size: 96, align: 'center', colour: C.lit, from: 9, to: 10.4 });

  // ---------- one voice goes quiet ----------
  if (t > 10.6) {
    const here = seg(t, 10.7, 11.3), fade = both(seg(t, 11.7, 13.3)), y = 400;
    g.save(); g.globalAlpha = here * (1 - fade); const far = mix(180, 900, out(seg(t, 10.8, 11.8))) * (1 - fade), loud = 105 * (1 - fade); thread(g, W / 2 + 150, W / 2 + far, y, time, loud, C.lit); g.translate(W, 0); g.scale(-1, 1); thread(g, W / 2 + 150, W / 2 + far, y, time, loud, C.lit); g.restore();
    glow(g, W / 2, y, 480, C.gold, 0.5 * here * (1 - fade)); at(g, W / 2, y, () => face(g, 'Nani', 0, 0, 138, C.lit), { scale: spring(seg(t, 10.7, 11.6)), alpha: 1 - fade });
    // Only an empty place stays, and the light drifts up.
    g.save(); g.globalAlpha = fade * (1 - seg(t, 13.7, 14.3)) * 0.8; g.strokeStyle = '#5d7383'; g.lineWidth = 5; g.setLineDash([5, 17]); g.lineCap = 'round'; g.beginPath(); g.arc(W / 2, y, 146, time * 0.1, time * 0.1 + TAU); g.stroke(); g.restore();
    for (let i = 0; i < 90; i++) { const from = 11.7 + dice(i, 1) * 1.2, u = clamp((t - from) / 1.7); if (u <= 0 || u >= 1) continue; const a = dice(i, 2) * TAU, r = dice(i, 3) * 140; g.globalAlpha = Math.sin(u * Math.PI) * 0.9; dot(g, W / 2 + Math.cos(a) * r + Math.sin(u * 5 + i) * 40 * u, y + Math.sin(a) * r - u * (160 + dice(i, 4) * 280), 2 + dice(i, 5) * 5, i % 3 ? C.lit : C.leaf); g.globalAlpha = 1; }
    words(g, 'And one day,\nyou can’t ask anymore.', W / 2, 780, t, { size: 118, align: 'center', from: 11.1, to: 13.75, step: 0.1 });
  }
  g.fillStyle = C.deep; g.globalAlpha = Math.max(1 - seg(t, 0, 0.6), seg(t, 13.8, 14.35)); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
}
