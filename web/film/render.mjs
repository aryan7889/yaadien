/** Makes the film: node film/render.mjs [output folder]. For single pictures: node film/render.mjs <folder> 12.5,40,...
 *  Needs `npx vite --port 5199` running, ffmpeg, and Chrome or Edge. Several hidden browsers each draw a part, and ffmpeg joins them with the music. */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FPS, LENGTH } from './timing.ts';

const folder = process.argv[2] ?? '../output/film', stills = process.argv[3], PARTS = stills ? Math.min(4, stills.split(',').length) : 6;
const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
mkdirSync(folder, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'film-')), total = Math.round(LENGTH * FPS), started = Date.now();
const times = stills?.split(','), parts = Array.from({ length: PARTS }, (_, i) => ({ from: Math.round((total * i) / PARTS), until: Math.round((total * (i + 1)) / PARTS), at: times?.filter((_, k) => k % PARTS === i), done: () => {}, browser: null, encoder: null }));

const server = createServer((req, res) => {
  const [, part, what] = req.url.split('/'), p = parts[part], chunks = [];
  req.on('data', (c) => chunks.push(c)); req.on('end', async () => {
    const body = Buffer.concat(chunks);
    if (what === 'error') { console.error('Part', part, body.toString()); process.exitCode = 1; }
    if (what === 'error' || what === 'done') { res.end(); p.browser.kill(); if (p.encoder) { p.encoder.on('close', p.done); p.encoder.stdin.end(); } else p.done(); return; }
    if (p.at) writeFileSync(join(folder, `still-${Number(p.at[what]).toFixed(1).padStart(5, '0')}.jpg`), body);
    else if (!p.encoder.stdin.write(body)) await new Promise((r) => p.encoder.stdin.once('drain', r));
    res.end();
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const to = `http://127.0.0.1:${server.address().port}`;

// The music is made at the same time as the pictures.
const music = stills ? null : new Promise((done, no) => spawn(process.execPath, ['film/music.mjs', join(work, 'music.wav')], { stdio: 'inherit' }).on('close', (code) => (code ? no(new Error('No music')) : done())));
await Promise.all(parts.map((p, i) => new Promise((done) => {
  p.done = done;
  if (!p.at) p.encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-threads', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', join(work, `${i}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ask = new URLSearchParams({ to, part: i, ...(p.at ? { at: p.at.join() } : { from: p.from, until: p.until }) });
  p.browser = spawn(browser, ['--headless=new', '--no-first-run', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${join(work, `b${i}`)}`, `http://localhost:5199/film/index.html?${ask}`], { stdio: 'ignore' });
})));
server.close();
if (!stills && !process.exitCode) {
  writeFileSync(join(work, 'list.txt'), parts.map((_, i) => `file '${i}.mp4'`).join('\n'));
  await music;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(work, 'list.txt'), '-i', join(work, 'music.wav'), '-c:v', 'copy', '-af', 'highpass=f=32,treble=g=3.5:f=3500,loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', join(folder, 'do-yaadein-film.mp4')], { stdio: 'inherit' });
}
console.log(`${stills ? 'Pictures' : 'Film'} ready in ${folder}, ${Math.round((Date.now() - started) / 1000)} s`);
await new Promise((r) => setTimeout(r, 800));
try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch { /* a browser still holds a file; the system clears it later */ }
process.exit();
