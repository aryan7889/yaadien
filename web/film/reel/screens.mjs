/** Photographs the app's pages for the reel into film/plates/reel/: node film/reel/screens.mjs [page,page [frame,frame]]
 *  Needs `npx vite --port 5199`, and the family's photos: node film/reel/photos.mjs */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PHONE, SCREENS } from './screens.ts';

const browser = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync), [, , only, some] = process.argv, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await Promise.all(Object.keys(SCREENS).filter((s) => !only || only.split(',').includes(s)).map(async (scene) => {
  const folder = `film/plates/reel/${scene}`, home = mkdtempSync(join(tmpdir(), 'screen-')); mkdirSync(folder, { recursive: true });
  const chrome = spawn(browser, ['--headless=new', '--no-first-run', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${home}`, 'about:blank'], { stdio: 'ignore' });
  try {
    const file = join(home, 'DevToolsActivePort'); while (!existsSync(file) || !readFileSync(file, 'utf8').includes('\n')) await sleep(100);
    const [tab] = (await (await fetch(`http://127.0.0.1:${readFileSync(file, 'utf8').split('\n')[0]}/json`)).json()).filter((t) => t.type === 'page'), socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
    await new Promise((r) => socket.addEventListener('open', r));
    socket.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.method === 'Runtime.exceptionThrown') console.error(scene, m.params.exceptionDetails.exception?.description); waiting.get(m.id)?.(m); });
    const send = (method, params = {}) => new Promise((done, no) => { waiting.set(++id, (m) => (m.error ? no(new Error(m.error.message)) : done(m.result))); socket.send(JSON.stringify({ id, method, params })); });
    const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
    await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: PHONE.width, height: PHONE.height, deviceScaleFactor: PHONE.scale, mobile: false });
    await send('Page.navigate', { url: `http://localhost:5199/film/reel/screens.html?scene=${scene}` });
    for (let i = 0; !(await run('window.ready === true').catch(() => false)); i++) { if (i > 300) throw new Error(`${scene} did not load`); await sleep(100); }
    // Thirty pictures a second, from a page that is moved on sixty times.
    for (const n of some ? some.split(',').map(Number) : Array.from({ length: Math.round(SCREENS[scene].long * 30) }, (_, i) => i)) { await run(`go(${n * 2})`); writeFileSync(`${folder}/${n}.jpg`, Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 94 })).data, 'base64')); }
  } finally { chrome.kill(); }
}));
process.exit();
