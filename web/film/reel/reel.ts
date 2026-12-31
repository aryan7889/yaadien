/** The reel's page: /film/reel/reel.html?t=12 plays a rough picture from 12 seconds, silently. render.mjs asks it for finished frames. */
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import { Camera, FPS, LENGTH } from './engine.ts';
import { look, overlay, prepare, ready } from './shots.ts';

const canvas = document.querySelector('canvas')!, g = canvas.getContext('2d')!, ask = new URLSearchParams(location.search), to = ask.get('to');
const tell = (what: string, body?: BodyInit) => fetch(`${to}/${ask.get('part')}/${what}`, { method: 'POST', mode: 'no-cors', ...(body ? { body } : {}) });
try {
  await Promise.all(["800 40px 'Red Hat Display Variable'", "900 40px 'Red Hat Display Variable'", "600 40px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f)));
  const camera = new Camera(); camera.look = look; await ready(camera);
  const draw = async (t: number, samples: number) => { await prepare(t); camera.draw(t, look(t, t), samples); g.drawImage(camera.gl.domElement, 0, 0); overlay(g, t); };
  if (to) {
    const samples = Number(ask.get('samples') ?? 24), stills = ask.get('at')?.split(',').map(Number);
    const send = async (t: number, n: number) => { await draw(t, samples); const b = await new Promise<Blob>((r) => canvas.toBlob((x) => r(x!), 'image/jpeg', 0.96)); await tell(String(n), b.slice(0, b.size, 'text/plain')); };
    if (stills) for (const [n, t] of stills.entries()) await send(t, n);
    else for (let n = Number(ask.get('from')); n < Number(ask.get('until')); n++) await send(n / FPS, n);
    await tell('done');
  } else {
    const start = performance.now() - Number(ask.get('t') ?? 0) * 1000, tick = async () => { await draw(((performance.now() - start) / 1000) % LENGTH, 2); requestAnimationFrame(tick); }; void tick();
  }
} catch (e) { if (to) await tell('error', String(e instanceof Error ? e.stack : e)); throw e; }
