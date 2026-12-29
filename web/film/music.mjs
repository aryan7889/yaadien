/** The film's music and sounds, made from nothing but numbers, so no licence is needed. node film/music.mjs <file.wav> */
import { writeFileSync } from 'node:fs';
import { BAR, BEAT, LENGTH, SCENES, SOUNDS } from './timing.ts';

const R = 48000, N = Math.ceil((LENGTH + 0.5) * R), L = new Float32Array(N), Q = new Float32Array(N), wet = new Float32Array(N), TAU = Math.PI * 2;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** Adds one sound: f(seconds, sample) → −1..1. */
function add(at, length, gain, pan, send, f) {
  const from = Math.round(at * R), l = gain * Math.sqrt(0.5 - pan / 2) * 1.4, r = gain * Math.sqrt(0.5 + pan / 2) * 1.4;
  for (let i = 0, n = Math.round(length * R); i < n; i++) { const k = from + i; if (k < 0) continue; if (k >= N) break; const v = f(i / R, i); L[k] += v * l; Q[k] += v * r; wet[k] += v * gain * send; }
}
/** A plucked string, near a santoor. */
function pluck(at, note, gain, pan = 0, length = 2.2, bright = 0.8) {
  const period = R / hz(note), size = Math.floor(period), mem = new Float32Array(size); let low = 0;
  for (let i = 0; i < size; i++) { low += (rnd() - low) * bright; mem[i] = low; }
  let p = 0, old = 0; const fade = 0.9965 - Math.max(0, note - 70) * 0.00006;
  add(at, length, gain, pan, 0.45, (t) => { const v = mem[p], next = mem[(p + 1) % size]; mem[p] = (v * 0.5 + next * 0.5) * fade; p = (p + 1) % size; old += (v - old) * 0.7; return old * Math.min(1, (length - t) * 8); });
}
function pad(at, notes, length, gain) {
  notes.forEach((m, n) => { const f = hz(m); for (const d of [-0.12, 0.11]) { const w = f * 2 ** (d / 12); add(at, length + 0.8, gain, d * 4, 0.6, (t) => { const e = Math.min(1, t / 0.7) * Math.min(1, (length + 0.8 - t) / 0.8), a = TAU * w * t + n; return e * (Math.sin(a) + 0.32 * Math.sin(2 * a) + 0.13 * Math.sin(3 * a + Math.sin(t * 2))) * 0.5; }); } });
}
/** Soft, breathy lead. */
const flute = (at, note, length, gain) => add(at, length + 0.15, gain, 0.1, 0.7, (t) => { const e = Math.min(1, t / 0.06) * Math.min(1, (length + 0.15 - t) / 0.18), a = TAU * hz(note) * t + 0.09 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 3) * 3; return e * (Math.sin(a) + 0.18 * Math.sin(2 * a) + 0.03 * rnd()); });
const bass = (at, note, length, gain) => add(at, length, gain, 0, 0.04, (t) => { const a = TAU * hz(note) * t; return Math.min(1, t * 120) * Math.exp(-t * 1.6) * Math.min(1, (length - t) * 20) * Math.tanh(1.5 * Math.sin(a) + 0.4 * Math.sin(2 * a)); });
const kick = (at, gain) => add(at, 0.4, gain, 0, 0.05, (t) => Math.exp(-t * 11) * Math.sin(TAU * (46 * t + 9 * (1 - Math.exp(-t * 32)))));
const shaker = (at, gain, pan) => { let o = 0; add(at, 0.09, gain, pan, 0.1, (t) => { const n = rnd(), v = n - o; o = n; return v * Math.min(1, t * 200) * Math.exp(-t * 48); }); };
/** Two tabla-like strokes. */
const na = (at, gain, pan = 0.25) => add(at, 0.35, gain, pan, 0.25, (t) => Math.exp(-t * 15) * (Math.sin(TAU * 392 * t) + 0.6 * Math.sin(TAU * 785 * t) + 0.3 * Math.sin(TAU * 1180 * t) * Math.exp(-t * 20)) + rnd() * 0.5 * Math.exp(-t * 170));
const ge = (at, gain) => add(at, 0.5, gain, -0.2, 0.15, (t) => Math.exp(-t * 7) * Math.sin(TAU * (88 * t + 5 * (1 - Math.exp(-t * 14)))));
const clap = (at, gain) => { let b = 0; add(at, 0.22, gain, 0, 0.35, (t) => { const n = rnd(); b += (n - b) * 0.45; return (n - b) * (t < 0.024 ? Math.exp(-(t % 0.012) * 260) : Math.exp(-(t - 0.024) * 24)); }); };

const SFX = {
  pop: (t, n) => add(t, 0.16, 0.2, (n % 3 - 1) * 0.3, 0.2, (s) => Math.exp(-s * 30) * Math.sin(TAU * (380 * s + 700 * s * s * 5)) * Math.min(1, s * 400)),
  tick: (t) => add(t, 0.08, 0.13, 0.15, 0.25, (s) => Math.exp(-s * 70) * Math.sin(TAU * 1500 * s)),
  whoosh: (t, n) => { let a = 0, b = 0; add(t, 0.75, 0.42, 0, 0.3, (s) => { const u = s / 0.75, c = 0.02 + 0.22 * Math.sin(u * Math.PI) ** 2; a += (rnd() - a) * c; b += (a - b) * c; return b * Math.sin(u * Math.PI) ** 1.5 * (n % 2 ? 1 : 0.8); }); },
  chime: (t) => [74, 78, 81, 86].forEach((m, i) => add(t + i * 0.055, 2.2, 0.075, i * 0.2 - 0.3, 0.9, (s) => Math.exp(-s * 2.6) * (Math.sin(TAU * hz(m) * s) + 0.35 * Math.sin(TAU * hz(m) * 2.76 * s) * Math.exp(-s * 5)) * Math.min(1, s * 300))),
  page: (t) => { let a = 0; add(t, 0.5, 0.35, 0.1, 0.2, (s) => { a += (rnd() - a) * 0.4; return (rnd() * 0.4 + a * 0.6) * Math.sin(Math.min(1, s / 0.5) * Math.PI) ** 2 * (0.5 + 0.5 * Math.sin(s * 70)); }); },
  off: (t) => { let ph = 0; add(t, 1.5, 0.3, 0, 0.5, (s) => { ph += (TAU * 210 * Math.exp(-s * 2.4)) / R; return Math.exp(-s * 1.8) * Math.tanh(2 * Math.sin(ph)); }); clap(t, 0.35); },
  low: (t) => add(t, 1.6, 0.4, 0, 0.3, (s) => Math.exp(-s * 2.8) * Math.sin(TAU * (40 * s + 6 * (1 - Math.exp(-s * 9))))),
  stamp: (t) => { kick(t, 0.65); clap(t, 0.22); },
};

const CHORDS = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 69], [43, 55, 59, 62, 69], [45, 57, 61, 64, 69]], ROOT = [38, 35, 31, 33];
const RUN = [[74, 69, 78, 74, 81, 78, 74, 69], [74, 66, 78, 71, 81, 78, 74, 71], [74, 67, 79, 74, 83, 79, 74, 71], [76, 69, 81, 76, 85, 81, 76, 73]];
/** How full the music is in every scene: [strings, drums, bass, tabla, lead]. */
const FULL = {
  problem: [0.5, 0, 0, 0, 0],
  dark: [0.5, 0, 0, 0, 0], quotes: [0.55, 0.25, 0, 0, 0], sky: [0.7, 0.4, 0.4, 0, 0], logo: [1, 0.8, 0.9, 0.5, 0], ways: [1, 1, 1, 1, 0], alone: [1, 1, 1, 1, 0], paper: [0.8, 0.7, 0.9, 0.6, 1], proof: [0.9, 1, 1, 1, 0], missed: [0.7, 0.5, 0.7, 0.4, 1],
  book: [1, 0.9, 1, 1, 1], photos: [1, 1, 1, 1, 0], languages: [1, 0.9, 1, 1, 1], board: [0.9, 0.9, 1, 1, 0], work: [0.9, 1, 1, 0.8, 0], day: [0.75, 0.35, 0.8, 0.3, 1], small: [1, 1, 1, 1, 0], nevers: [0.9, 1.1, 1, 1, 0], end: [0.9, 0.35, 0.7, 0, 1],
};
const TUNE = [[[0, 78, 1.4], [1.5, 76, 0.4], [2, 74, 1.8]], [[0, 71, 1.4], [1.5, 74, 0.4], [2, 78, 1.8]], [[0, 79, 1.4], [1.5, 78, 0.4], [2, 74, 1.8]], [[0, 76, 2.4], [2.5, 73, 0.4], [3, 74, 0.9]]];

for (const { id, from, to } of SCENES) {
  const [strings, drums, low, tabla, lead] = FULL[id];
  for (let t = from; t < to - 0.01; t += BAR) {
    const bar = Math.round(t / BAR), c = (bar + 2) % 4, inside = Math.round((t - from) / BAR), hush = (id === 'dark' && inside === 1) || (id === 'problem' && inside === 5), last = t + BAR > LENGTH - 0.1, wait = id === 'end' && inside > 2;
    pad(t, CHORDS[c], BAR, hush ? 0.022 : 0.045);
    if (last) { [62, 69, 74, 78, 81].forEach((m, i) => pluck(t + i * 0.05, m, 0.4, i * 0.2 - 0.4, 2.4)); continue; }
    RUN[c].forEach((m, i) => { if (hush ? i > 0 : strings < 0.6 && i % 2) return; pluck(t + i * BEAT * 0.5 + (i % 2) * 0.012, m - (strings < 0.6 ? 12 : 0), 0.34 * strings * (i % 4 ? 0.75 : 1), i % 2 ? 0.45 : -0.45); if (strings >= 1 && i % 4 === 3) pluck(t + (i + 0.5) * BEAT * 0.5, m + 12, 0.13, 0.6, 1); });
    if (low) { bass(t, ROOT[c], 1.1, 0.34 * low); bass(t + BEAT * 2.5, ROOT[c], 0.55, 0.26 * low); if (drums > 0.8) bass(t + BEAT * 3.5, ROOT[c] + 12, 0.3, 0.16); }
    if (!wait) for (let b = 0; b < 4; b++) {
      const s = t + b * BEAT;
      if (drums >= 0.7 || (drums && b % 2 === 0)) kick(s, 0.52 * Math.min(1, drums + 0.2));
      if (drums >= 0.8 && b % 2) clap(s, 0.17);
      if (drums >= 0.7) for (let k = 0; k < 4; k++) shaker(s + (k * BEAT) / 4, k === 2 ? 0.15 : 0.07, 0.35);
    }
    if (tabla) [[0, 'g'], [0.75, 'n'], [1.5, 'n'], [2, 'g'], [2.5, 'n'], [3, 'n'], [3.25, 'n'], [3.5, 'g'], ...(c === 3 ? [[3.75, 'n']] : [])].forEach(([b, k]) => (k === 'g' ? ge(t + b * BEAT, 0.3 * tabla) : na(t + b * BEAT, 0.09 * tabla)));
    if (lead && !(id === 'missed' && inside < 2)) TUNE[c].forEach(([b, m, d]) => flute(t + b * BEAT, m, d * BEAT, 0.085 * lead));
  }
}
SOUNDS.forEach(({ at, sound }, n) => SFX[sound](at, n));

// A room around it: a few delays that feed themselves.
const out = [new Float32Array(N), new Float32Array(N)];
[[1557, 1617, 1491, 1422, 1277, 1356], [1580, 1640, 1514, 1445, 1300, 1379]].forEach((set, side) => {
  for (const d of set) { const size = Math.round((d * R) / 44100) * 2, mem = new Float32Array(size); let p = 0, soft = 0; for (let i = 0; i < N; i++) { const v = mem[p]; soft = v * 0.65 + soft * 0.35; mem[p] = wet[i] * 0.16 + soft * 0.8; p = (p + 1) % size; out[side][i] += v; } }
  for (const d of [556, 441, 341]) { const mem = new Float32Array(d + side * 23); let p = 0; const o = out[side]; for (let i = 0; i < N; i++) { const v = mem[p], x = o[i]; mem[p] = x + v * 0.5; o[i] = v - x * 0.5; p = (p + 1) % mem.length; } }
});
const pcm = Buffer.alloc(44 + N * 4); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(R, 24); pcm.writeUInt32LE(R * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
let peak = 0;
for (let i = 0; i < N; i++) { const fade = Math.min(1, i / (0.4 * R), (LENGTH * R - i) / (1.2 * R)); [L[i] + out[0][i], Q[i] + out[1][i]].forEach((v, k) => { const y = Math.tanh(v * 0.85) * Math.max(0, fade); peak = Math.max(peak, Math.abs(y)); pcm.writeInt16LE(Math.round(y * 32000), 44 + i * 4 + k * 2); }); }
writeFileSync(process.argv[2], pcm);
console.log(`Music: ${LENGTH.toFixed(1)} s, loudest point ${peak.toFixed(2)}`);
