/** Makes the film: node film/render.mjs [output folder]. For single pictures: node film/render.mjs <folder> 12.5,40,...
 *  To draw only some seconds again inside the finished film, and keep its sound: node film/render.mjs <folder> 38-48.4,69.2-79.6
 *  To put new seconds before the finished film, after a scene was added at the start: node film/render.mjs <folder> 0+14.4
 *  Needs `npx vite --port 5199` running, ffmpeg, and Chrome or Edge. Several hidden browsers each draw a part, and ffmpeg joins them with the music. */
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FPS, LENGTH } from './timing.ts';

const folder = process.argv[2] ?? '../output/film', which = process.argv[3], before = which?.includes('+') ? Number(which.split('+')[1]) : 0, again = before ? [[0, before]] : which?.includes('-') ? which.split(',').map((s) => s.split('-').map(Number)) : null, stills = again ? undefined : which;
const PARTS = stills ? Math.min(4, stills.split(',').length) : 8, film = join(folder, 'do-yaadein-film.mp4');
const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
mkdirSync(folder, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'film-')), total = Math.round(LENGTH * FPS), started = Date.now();
// A film can only be cut where a whole picture is saved, so the pieces grow to the nearest of those.
const pieces = [];
if (before) pieces.push({ from: 0, until: Math.round(before * FPS) });
else if (again) {
  const whole = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-skip_frame', 'nokey', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', film], { encoding: 'utf8' }).split('\n').filter(Boolean).map((s) => Math.round(parseFloat(s) * FPS));
  for (const [a, b] of again) pieces.push({ from: whole.findLast((k) => k <= a * FPS), until: whole.find((k) => k >= b * FPS) ?? total });
}
const each = PARTS / (pieces.length || 1), cut = (i) => { const p = pieces[Math.floor(i / each)] ?? { from: 0, until: total }, at = (n) => Math.round(p.from + ((p.until - p.from) * n) / each); return { from: at(i % each), until: at((i % each) + 1) }; };
const times = stills?.split(','), parts = Array.from({ length: PARTS }, (_, i) => ({ ...cut(i), at: times?.filter((_, k) => k % PARTS === i), done: () => {}, browser: null, encoder: null }));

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
// A film that became longer or shorter needs new music too.
const length = again ? Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film], { encoding: 'utf8' })) : 0, retimed = again && Math.abs(length - LENGTH) > 0.1;
const LOUD = 'highpass=f=32,treble=g=3.5:f=3500,loudnorm=I=-15:TP=-1.5:LRA=11';
const music = which && !retimed ? null : new Promise((done, no) => spawn(process.execPath, ['film/music.mjs', join(work, 'music.wav')], { stdio: 'inherit' }).on('close', (code) => (code ? no(new Error('No music')) : done())));
await Promise.all(parts.map((p, i) => new Promise((done) => {
  p.done = done;
  if (!p.at) p.encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-threads', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', join(work, `${i}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ask = new URLSearchParams({ to, part: i, ...(p.at ? { at: p.at.join() } : { from: p.from, until: p.until }) });
  p.browser = spawn(browser, ['--headless=new', '--no-first-run', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${join(work, `b${i}`)}`, `http://localhost:5199/film/index.html?${ask}`], { stdio: 'ignore' });
})));
server.close();
if (again && !process.exitCode) {
  await music;
  const edges = before ? [] : pieces.flatMap((p) => [p.from, p.until]).filter((n) => n > 0 && n < total);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-an', '-c:v', 'copy', ...(before ? [join(work, 'old.mp4')] : ['-f', 'segment', '-segment_frames', edges.join(), '-reset_timestamps', '1', join(work, 'old%d.mp4')])]);
  const starts = [0, ...edges], order = starts.flatMap((s, n) => { const p = pieces.findIndex((q) => q.from === s); return p < 0 ? [`old${n}`] : Array.from({ length: each }, (_, k) => p * each + k); });
  if (before) order.push('old');
  writeFileSync(join(work, 'list.txt'), order.map((name) => `file '${name}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(work, 'list.txt'), '-i', retimed ? join(work, 'music.wav') : film, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...(retimed ? ['-af', LOUD, '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : ['-c:a', 'copy']), '-movflags', '+faststart', join(work, 'new.mp4')], { stdio: 'inherit' });
  copyFileSync(join(work, 'new.mp4'), film);
  console.log('Drawn again:', pieces.map((p) => `${(p.from / FPS).toFixed(2)} to ${(p.until / FPS).toFixed(2)} s`).join(', '));
} else if (!stills && !process.exitCode) {
  writeFileSync(join(work, 'list.txt'), parts.map((_, i) => `file '${i}.mp4'`).join('\n'));
  await music;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(work, 'list.txt'), '-i', join(work, 'music.wav'), '-c:v', 'copy', '-af', LOUD, '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', film], { stdio: 'inherit' });
}
console.log(`${stills ? 'Pictures' : 'Film'} ready in ${folder}, ${Math.round((Date.now() - started) / 1000)} s`);
await new Promise((r) => setTimeout(r, 800));
try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch { /* a browser still holds a file; the system clears it later */ }
process.exit();
