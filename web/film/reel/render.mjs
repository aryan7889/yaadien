/** Makes the reel: node film/reel/render.mjs [folder]. Single pictures: node film/reel/render.mjs <folder> 1.5,12 [samples]
 *  Only some seconds again, the rest is kept: node film/reel/render.mjs <folder> 4-9,21-26
 *  Needs `npx vite --port 5199`, ffmpeg, and Chrome or Edge. Every frame is kept as a picture in <folder>/frames until the next time. */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FPS = 30, LENGTH = 30, folder = process.argv[2] ?? '../output/reel', which = process.argv[3], samples = process.argv[4] ?? 24, spans = which?.includes('-') ? which.split(',').map((s) => s.split('-').map(Number)) : which ? null : [[0, LENGTH]], stills = spans ? null : which.split(','), frames = join(folder, 'frames');
const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync), PARTS = 2, started = Date.now(), work = mkdtempSync(join(tmpdir(), 'reel-'));
mkdirSync(frames, { recursive: true });
const jobs = stills ? [{ at: stills }] : spans.flatMap(([a, b]) => Array.from({ length: Math.ceil(b - a) }, (_, i) => ({ from: Math.round((a + i) * FPS), until: Math.round(Math.min(b, a + i + 1) * FPS) })));
const waiting = new Map(); let count = 0;
const server = createServer((req, res) => {
  const [, part, what] = req.url.split('/'), job = waiting.get(part), chunks = [];
  req.on('data', (c) => chunks.push(c)); req.on('end', () => {
    const body = Buffer.concat(chunks); res.end();
    if (what === 'error') { console.error(body.toString()); process.exitCode = 1; job.done(); } else if (what === 'done') job.done();
    else { count++; writeFileSync(job.at ? join(folder, `still-${job.at[what]}.jpg`) : join(frames, `${what.padStart(4, '0')}.jpg`), body); }
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const to = `http://127.0.0.1:${server.address().port}`; let id = 0;
await Promise.all(Array.from({ length: PARTS }, async () => {
  while (jobs.length && !process.exitCode) {
    // One browser draws several seconds in a row, because starting costs more than drawing.
    const first = jobs.shift(); if (!stills) while (jobs[0] && jobs[0].from === first.until && first.until - first.from < 150) first.until = jobs.shift().until;
    const part = String(id++), ask = new URLSearchParams({ to, part, samples, ...(first.at ? { at: first.at.join() } : { from: first.from, until: first.until }) });
    await new Promise((done) => { waiting.set(part, { ...first, done }); const b = spawn(browser, ['--headless=new', '--no-first-run', '--disable-extensions', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${join(work, `b${part}`)}`, `http://localhost:5199/film/reel/reel.html?${ask}`], { stdio: 'ignore' }); waiting.get(part).done = () => { b.kill(); done(); }; });
  }
}));
server.close();
if (!stills && !process.exitCode) {
  execFileSync(process.execPath, ['film/reel/music.mjs', join(work, 'music.wav')], { stdio: 'inherit' });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', join(frames, '%04d.jpg'), '-i', join(work, 'music.wav'), '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '22M', '-bufsize', '30M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-af', 'highpass=f=28,equalizer=f=230:t=o:w=1.4:g=-2.5,treble=g=6:f=2600,volume=4dB,alimiter=limit=0.84:attack=4:release=90:level=0', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-t', String(LENGTH), '-movflags', '+faststart', join(folder, 'yaadien-reel.mp4')], { stdio: 'inherit' });
}
console.log(`${count} pictures in ${Math.round((Date.now() - started) / 1000)} s`);
await new Promise((r) => setTimeout(r, 600)); try { rmSync(work, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 }); } catch { /* a browser still holds a file */ }
process.exit();
