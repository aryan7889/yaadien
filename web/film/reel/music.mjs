/** The reel's music and sounds, made from numbers alone, so no licence is needed: node film/reel/music.mjs <file.wav>
 *  A lonely piano, then strings, a plucked string and a heartbeat when the postcards start, a flute when the family is together. */
import { writeFileSync } from 'node:fs';

const R = 48000, LONG = 30, N = LONG * R, L = new Float32Array(N), Q = new Float32Array(N), wet = new Float32Array(N), TAU = Math.PI * 2;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1, hz = (m) => 440 * 2 ** ((m - 69) / 12), clamp = (x) => Math.min(1, Math.max(0, x));
function add(at, long, gain, pan, send, f) { const from = Math.round(at * R), l = gain * Math.sqrt(0.5 - pan / 2) * 1.4, r = gain * Math.sqrt(0.5 + pan / 2) * 1.4; for (let i = 0, n = Math.round(long * R); i < n; i++) { const k = from + i; if (k < 0) continue; if (k >= N) break; const v = f(i / R); L[k] += v * l; Q[k] += v * r; wet[k] += v * gain * send; } }

/* ---------- instruments ---------- */
/** A felt piano: partials a little too wide, the high ones gone sooner, and the soft knock of the hammer. */
function piano(at, note, gain, long = 3.2) {
  const f = hz(note), P = Array.from({ length: 7 }, (_, i) => { const n = i + 1; return { w: TAU * f * n * Math.sqrt(1 + 0.0004 * n * n), a: Math.exp(-i * (0.72 + (note - 50) * 0.012)) * (i === 1 ? 1.15 : 1), d: 0.75 + n * 0.55 + (note - 48) * 0.022 }; }).filter((p) => p.w < 9000 * TAU);
  let knock = 0; add(at, long, gain * 0.62, (note - 64) / 60, 0.5, (t) => { let v = 0; for (const p of P) v += p.a * Math.exp(-t * p.d) * (Math.sin(p.w * t) + 0.35 * Math.sin(p.w * 1.0012 * t + 1)); knock += (rnd() - knock) * 0.08; return (v * Math.min(1, t * 160) + knock * 1.4 * Math.exp(-t * 60)) * Math.min(1, (long - t) * 3); });
}
/** Strings: several players, never quite together, through a soft filter. */
function strings(at, notes, long, g0, g1 = g0, bright = 0.09) {
  notes.forEach((note, n) => [-0.11, 0.03, 0.12].forEach((d, k) => { const f = hz(note + d); let a = rnd() * 0.5 + 0.5, low = 0, low2 = 0; add(at, long + 0.9, 1, (k - 1) * 0.55 + (n % 2 ? 0.12 : -0.12), 0.65, (t) => { a += (f * (1 + 0.0022 * Math.sin(t * 32 + k * 2 + n))) / R; const saw = 2 * (a % 1) - 1, open = bright * (1 + (g1 > g0 ? 1.2 * clamp(t / long) : 0)); low += (saw - low) * open; low2 += (low - low2) * open; return low2 * (g0 + (g1 - g0) * clamp(t / long)) * Math.min(1, t / 0.55) * clamp((long + 0.9 - t) / 0.9); }); }));
}
function pluck(at, note, gain, pan = 0, long = 1.9) { const size = Math.floor(R / hz(note)), mem = new Float32Array(size); let low = 0, p = 0, old = 0; for (let i = 0; i < size; i++) { low += (rnd() - low) * 0.6; mem[i] = low; } add(at, long, gain, pan, 0.45, (t) => { const v = mem[p]; mem[p] = (v + mem[(p + 1) % size]) * 0.4982; p = (p + 1) % size; old += (v - old) * 0.6; return old * Math.min(1, (long - t) * 8); }); }
const flute = (at, note, long, gain) => { let b = 0; add(at, long + 0.22, gain, 0.08, 0.8, (t) => { const e = Math.min(1, t / 0.09) * clamp((long + 0.22 - t) / 0.24), bend = -0.35 * Math.exp(-t * 22), a = TAU * hz(note + bend) * t + 0.13 * Math.sin(TAU * 5.1 * t) * clamp(t * 2 - 0.4); b += (rnd() - b) * 0.25; return e * (Math.sin(a) + 0.22 * Math.sin(2 * a) + 0.07 * Math.sin(3 * a) + 0.1 * b); }); };
const bass = (at, note, long, gain) => add(at, long, gain, 0, 0.05, (t) => { const a = TAU * hz(note) * t; return Math.min(1, t * 60) * Math.exp(-t * 0.9) * clamp((long - t) * 8) * Math.tanh(1.4 * Math.sin(a) + 0.35 * Math.sin(2 * a)); });
const heart = (at, gain) => add(at, 0.45, gain, 0, 0.12, (t) => Math.exp(-t * 10) * Math.sin(TAU * (47 * t + 7 * (1 - Math.exp(-t * 30)))));
const shaker = (at, gain, pan) => { let o = 0; add(at, 0.09, gain, pan, 0.15, (t) => { const n = rnd(), v = n - o; o = n; return v * Math.min(1, t * 160) * Math.exp(-t * 46); }); };
const tabla = (at, gain, high) => add(at, 0.45, gain, high ? 0.25 : -0.2, 0.25, (t) => high ? Math.exp(-t * 14) * (Math.sin(TAU * 294 * t) + 0.6 * Math.sin(TAU * 589 * t)) + rnd() * 0.35 * Math.exp(-t * 170) : Math.exp(-t * 7) * Math.sin(TAU * (78 * t + 5 * (1 - Math.exp(-t * 13)))));

/* ---------- sounds of what is seen ---------- */
const whoosh = (at, long, gain, pan = 0, bright = 0.24) => { let a = 0, b = 0; add(at, long, gain, pan, 0.35, (t) => { const u = t / long, c = 0.015 + bright * Math.sin(u * Math.PI) ** 2; a += (rnd() - a) * c; b += (a - b) * c; return b * Math.sin(u * Math.PI) ** 1.6 * 1.6; }); };
const paper = (at, gain, long = 0.38) => { let a = 0; add(at, long, gain, 0.12, 0.2, (t) => { a += (rnd() - a) * 0.45; return (rnd() * 0.3 + a * 0.7) * Math.sin(clamp(t / long) * Math.PI) ** 2 * (0.55 + 0.45 * Math.sin(t * 95 + 3 * Math.sin(t * 23))); }); };
const bell = (at, notes, gain, gap = 0.06, long = 2.6) => notes.forEach((m, i) => add(at + i * gap, long, gain, (i % 2 ? 0.35 : -0.35) * (i / notes.length + 0.3), 0.95, (t) => Math.min(1, t * 400) * Math.exp(-t * 2.2) * (Math.sin(TAU * hz(m) * t) + 0.32 * Math.sin(TAU * hz(m) * 2.76 * t) * Math.exp(-t * 6))));
const boom = (at, gain) => add(at, 2.2, gain, 0, 0.35, (t) => Math.exp(-t * 2.3) * Math.sin(TAU * (41 * t + 9 * (1 - Math.exp(-t * 8)))) + 0.25 * rnd() * Math.exp(-t * 40));
const pop = (at, gain, n = 0) => add(at, 0.13, gain, (n % 3 - 1) * 0.4, 0.3, (t) => Math.exp(-t * 34) * Math.min(1, t * 500) * Math.sin(TAU * ((420 + n * 45) * t + 2400 * t * t)));
const tap = (at) => add(at, 0.06, 0.22, 0, 0.2, (t) => Math.exp(-t * 90) * (Math.sin(TAU * 900 * t) + 0.5 * rnd()));
const rise = (at, long, gain) => { let a = 0; add(at, long, gain, 0, 0.6, (t) => { const u = t / long; a += (rnd() - a) * (0.02 + 0.3 * u * u); return (a * 0.9 + 0.1 * Math.sin(TAU * (180 * t + 160 * t * t))) * u ** 2.4 * clamp((long - t) * 40); }); };
const buzz = (at, long) => add(at, long, 0.17, 0.15, 0.1, (t) => Math.tanh(3 * Math.sin(TAU * 148 * t)) * (0.7 + 0.3 * Math.sin(TAU * 37 * t)) * Math.min(1, t * 60, (long - t) * 60));
/** Places: the hum of a city, and an evening in a village with birds and a fire. */
const place = (from, to, gain, f) => { const long = to - from; add(from, long, gain, 0, 0.1, (t) => f(t) * Math.min(1, t * 6, (long - t) * 5)); };
{ let a = 0, b = 0; place(0, 2.15, 1.5, (t) => { a += (rnd() - a) * 0.012; b += (rnd() - b) * 0.15; return a * (0.8 + 0.2 * Math.sin(t * 3)) + 0.012 * b; }); }
{ let a = 0; place(4.95, 9, 0.75, () => (a += (rnd() - a) * 0.012)); }
const bird = (at, f, pan, gain = 0.035) => { for (let i = 0; i < 3 + Math.floor((rnd() + 1) * 1.5); i++) add(at + i * 0.13, 0.1, gain, pan, 0.6, (t) => Math.sin((t / 0.1) * Math.PI) ** 1.5 * Math.sin(TAU * (f * t + (900 + i * 160) * Math.sin(t * 42) / 42))); };
[[2.25, 3300, -0.6], [2.95, 4100, 0.5], [3.3, 2900, -0.2], [4.05, 3700, 0.7], [4.6, 3200, -0.5], [7.3, 3500, 0.5], [23.7, 3400, -0.5], [24.6, 3900, 0.6], [25.1, 3000, 0.1]].forEach(([t, f, p]) => bird(t, f, p));
for (let i = 0; i < 26; i++) { const t = 3.45 + ((rnd() + 1) / 2) * 0.9; add(t, 0.02, 0.09, -0.2, 0.1, (s) => rnd() * Math.exp(-s * 300)); }

whoosh(1.62, 0.75, 0.62, 0.2); whoosh(4.85, 0.7, 0.4); buzz(5.78, 0.28); buzz(6.2, 0.28); bell(7.36, [86, 81], 0.05, 0.09, 0.9); rise(8.05, 0.97, 0.55); boom(9, 0.3); whoosh(9.05, 1, 0.55, -0.3); paper(9.12, 0.24, 0.5); whoosh(10.1, 0.8, 0.3, 0.4); paper(10.2, 0.14, 0.5); rise(10.45, 0.87, 0.6);
boom(11.3, 0.62); bell(11.34, [74, 78, 81, 86, 90], 0.085, 0.075, 3); whoosh(12.45, 0.6, 0.45); heart(13.02, 0.5);
{ let a = 0; add(13.5, 1.4, 0.05, 0.1, 0.05, (t) => { a += (rnd() - a) * 0.6; return (rnd() - a) * Math.max(0, Math.sin(t * 26) * Math.sin(t * 7.3)) ** 0.8; }); } // the pen
paper(14.95, 0.3); whoosh(15.05, 0.95, 0.75, 0.3, 0.3); paper(15.3, 0.2, 0.5); heart(15.95, 0.6); bell(15.97, [81, 86], 0.1, 0.1, 1.6); paper(16.27, 0.34, 0.45); whoosh(16.92, 0.62, 0.55); [0, 1, 2, 3].forEach((i) => pop(17.5 + i * 0.09, 0.17, i)); tap(18.05); paper(18.1, 0.24, 0.3); bell(18.55, [90], 0.045, 0, 1.2); whoosh(18.92, 0.62, 0.55); [0, 1, 2, 3, 4].forEach((i) => pop(19.3 + i * 0.07, 0.15, i)); [19.55, 20.05].forEach((t) => paper(t, 0.26, 0.32)); whoosh(20.3, 0.8, 0.6, 0, 0.3); paper(20.96, 0.2);
whoosh(22.95, 0.9, 0.34); bell(24.75, [81, 86, 90], 0.05, 0.12, 2); rise(25.05, 0.97, 0.62); boom(26, 0.7); bell(26.1, [74, 78, 81, 86, 90, 93], 0.085, 0.085, 3.4); whoosh(26.2, 0.7, 0.3); paper(26.5, 0.16, 0.4); bell(28.36, [81, 78, 74], 0.075, 0.16, 1.7);

/* ---------- the music ---------- */
// The first notes stand alone.
[[0, 47, 0.3], [0.02, 59, 0.24], [0.04, 66, 0.3], [0.5, 74, 0.27], [1, 73, 0.24], [1.5, 69, 0.24], [2, 43, 0.32], [2.02, 59, 0.24], [2.04, 71, 0.32], [2.5, 74, 0.27], [3, 78, 0.3], [3.5, 42, 0.3], [3.52, 57, 0.23], [3.54, 76, 0.3], [4, 74, 0.26], [4.25, 69, 0.22], [4.5, 66, 0.24], [5, 40, 0.3], [5.02, 55, 0.23], [5.04, 71, 0.3], [5.75, 67, 0.2], [6.5, 66, 0.2], [7, 45, 0.3], [7.02, 57, 0.22], [7.04, 69, 0.28], [7.75, 64, 0.2], [8.5, 62, 0.18]].forEach(([t, m, g]) => piano(t, m, g, 3.4));
strings(2, [55, 62], 3, 0.05, 0.1); strings(5, [52, 59, 67], 2, 0.09); strings(7, [57, 62, 64], 1.9, 0.09, 0.06);
strings(9, [43, 55, 62, 67, 71], 1.15, 0.13, 0.17); strings(10.15, [45, 57, 64, 69, 73], 1.05, 0.16, 0.26, 0.11); for (let i = 0; i < 9; i++) piano(9 + i * 0.25, [67, 71, 74, 79, 69, 73, 76, 81, 85][i], 0.2 + i * 0.014, 1.8);
strings(11.3, [38, 50, 57, 62, 66, 74], 1.6, 0.21, 0.12, 0.1); [38, 50, 62, 66, 69, 74].forEach((m, i) => piano(11.3 + i * 0.018, m, 0.32, 3)); [78, 81, 86].forEach((m, i) => piano(11.8 + i * 0.25, m, 0.2, 2));
const BARS = [[13, [50, 57, 62, 66], 38, [74, 78, 81, 86]], [15, [49, 57, 61, 64], 37, [73, 76, 81, 85]], [17, [47, 54, 62, 66], 35, [71, 74, 78, 83]], [19, [43, 55, 59, 62], 31, [71, 74, 79, 83]], [21, [43, 55, 59, 66], 31, [71, 74, 78, 81]], [23, [42, 57, 62, 66], 30, [69, 74, 78, 81]], [25, [45, 57, 62, 64], 33, [69, 73, 76, 81]]];
for (const [t, chord, root, run] of BARS) {
  const demo = t < 21, long = t === 25 ? 1 : 2; strings(t, chord, long, t < 21 ? 0.1 : 0.15 + (t - 21) * 0.012, t === 25 ? 0.32 : undefined, demo ? 0.08 : 0.1); bass(t, root + 12 * (root < 33 ? 1 : 0), long, demo ? 0.24 : 0.2);
  for (let i = 0; i < long * 4; i++) { const s = t + i * 0.25, m = run[[0, 2, 1, 3, 2, 1, 3, 2][i]]; if (demo) pluck(s, m, 0.25 * (i % 4 ? 0.8 : 1), i % 2 ? 0.4 : -0.4); if (!demo || i % 2 === 0) piano(s, m - 12, demo ? 0.17 : 0.2, 1.8); }
  if (demo) for (let b = 0; b < 4; b++) { heart(t + b * 0.5, b % 2 ? 0.26 : 0.46); if (b % 2) tabla(t + b * 0.5, 0.085, true); tabla(t + b * 0.5 + 0.375, 0.05, true); if (b === 0) tabla(t, 0.2, false); for (let k = 0; k < 4; k++) shaker(t + b * 0.5 + k * 0.125, k === 2 ? 0.11 : 0.05, 0.4); } else for (let b = 0; b < long; b++) { heart(t + b, 0.4); heart(t + b + 0.28, 0.22); }
}
[[17, 78, 0.9], [18, 76, 0.45], [18.5, 74, 0.45], [19, 79, 0.95], [20, 78, 0.45], [20.5, 74, 0.45], [21, 78, 1.4], [22.5, 81, 0.45], [23, 81, 0.95], [24, 78, 0.45], [24.5, 74, 0.45], [25, 76, 0.95], [26, 74, 1.9], [28.35, 78, 0.5], [28.9, 74, 1]].forEach(([t, m, d]) => flute(t, m, d, t < 21 ? 0.06 : 0.092));
strings(26, [38, 50, 57, 62, 66, 69, 74], 2.3, 0.24, 0.15, 0.11); [26, 38, 50, 57, 62, 66, 69, 74, 78].forEach((m, i) => piano(26 + i * 0.016, m + (m < 30 ? 12 : 0), 0.34, 4)); bass(26, 38, 2.3, 0.26); [[27, 81], [27.5, 78], [28, 76]].forEach(([t, m]) => piano(t, m, 0.22, 2.4)); strings(28.35, [38, 50, 57, 62, 66], 0.8, 0.14, 0.05); [38, 50, 57, 62, 66, 74].forEach((m, i) => piano(28.36 + i * 0.05, m, 0.28, 1.7));

/* ---------- a room around it, and the file ---------- */
const room = [new Float32Array(N), new Float32Array(N)];
[[1557, 1617, 1491, 1422, 1277, 1356], [1580, 1640, 1514, 1445, 1300, 1379]].forEach((set, side) => {
  for (const d of set) { const size = Math.round((d * R) / 44100) * 2, mem = new Float32Array(size); let p = 0, soft = 0; for (let i = 0; i < N; i++) { const v = mem[p]; soft = v * 0.62 + soft * 0.38; mem[p] = wet[i] * 0.15 + soft * 0.83; p = (p + 1) % size; room[side][i] += v; } }
  for (const d of [556, 441, 341]) { const mem = new Float32Array(d + side * 23); let p = 0; for (let i = 0; i < N; i++) { const v = mem[p], x = room[side][i]; mem[p] = x + v * 0.5; room[side][i] = v - x * 0.5; p = (p + 1) % mem.length; } }
});
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i] + room[0][i]), Math.abs(Q[i] + room[1][i]));
const pcm = Buffer.alloc(44 + N * 4), k = 1.25 / peak; pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(R, 24); pcm.writeUInt32LE(R * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const fade = Math.min(1, i / (0.01 * R), (N - i) / (0.7 * R)); [L[i] + room[0][i], Q[i] + room[1][i]].forEach((v, c) => pcm.writeInt16LE(Math.round(Math.tanh(v * k) * fade * 31000), 44 + i * 4 + c * 2)); }
writeFileSync(process.argv[2], pcm); console.log(`Music: ${LONG} s`);
