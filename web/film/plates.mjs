/** Photographs the app's real screens, frame by frame, for the film: node film/plates.mjs [screen,screen [frame,frame,…]]
 *  Needs `npx vite --port 5199` running. The pictures go to film/plates/, which is never committed. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FPS } from './timing.ts';
import { PLATES } from './plates.ts';

const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync), PARTS = 3;
const [, , only, some] = process.argv, sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const count = (scene) => Math.round((PLATES[scene].to - PLATES[scene].from) * FPS);
async function part(scene, frames, last) {
  const { width, height, scale } = PLATES[scene], home = mkdtempSync(join(tmpdir(), 'plate-'));
  const chrome = spawn(browser, ['--headless=new', '--no-first-run', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'], { stdio: 'ignore' });
  try {
    const file = join(home, 'DevToolsActivePort');
    while (!existsSync(file) || !readFileSync(file, 'utf8').includes('\n')) await sleep(100);
    const port = readFileSync(file, 'utf8').split('\n')[0], [tab] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page');
    const socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
    await new Promise((r) => socket.addEventListener('open', r));
    socket.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.method === 'Runtime.exceptionThrown') console.error(scene, m.params.exceptionDetails.exception?.description); waiting.get(m.id)?.(m); });
    const send = (method, params = {}) => new Promise((done, no) => { waiting.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : done(m.result))); socket.send(JSON.stringify({ id, method, params })); });
    const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    await send('Page.navigate', { url: `http://localhost:5199/film/app.html?scene=${scene}` });
    for (let i = 0; !(await run('window.ready === true').catch(() => false)); i++) { if (i > 300) throw new Error(`${scene} did not load`); await sleep(100); }
    for (const n of frames) {
      await run(`go(${n})`);
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
      writeFileSync(`film/plates/${scene}/${n}.jpg`, Buffer.from(data, 'base64'));
    }
    if (frames.at(-1) === last) { await run(`go(${count(scene)})`); const spots = await run('window.spots'); writeFileSync(`film/plates/${scene}/spots.json`, JSON.stringify(spots)); if (some) console.log(scene, JSON.stringify(spots)); }
  } finally { chrome.kill(); }
}
const started = Date.now(), jobs = Object.keys(PLATES).filter((s) => !only || only.split(',').includes(s)).flatMap((scene) => {
  mkdirSync(`film/plates/${scene}`, { recursive: true });
  const total = count(scene), frames = some ? some.split(',').map(Number) : Array.from({ length: total }, (_, i) => i), size = Math.ceil(frames.length / (some ? 1 : PARTS));
  return Array.from({ length: Math.ceil(frames.length / size) }, (_, i) => async () => {
    const mine = frames.slice(i * size, (i + 1) * size);
    // Vite may reload the page once while it prepares a package.
    await part(scene, mine, frames.at(-1)).catch((e) => { console.error(scene, e.message, '(once more)'); return part(scene, mine, frames.at(-1)); });
  });
});
// Not too many browsers at once, so that the computer stays usable.
await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) await jobs.shift()(); }));
console.log(`Plates ready, ${Math.round((Date.now() - started) / 1000)} s`);
process.exit();
