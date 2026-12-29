/** The film's page. Open /film/index.html to watch it without sound (?t=60 starts at a minute). render.mjs asks it for single frames instead. */
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import '../src/styles/tokens.css';
import { load, frame, prepare } from './scenes.ts';
import { FPS, LENGTH, SCENES } from './timing.ts';

const canvas = document.querySelector('canvas')!, g = canvas.getContext('2d')!, ask = new URLSearchParams(location.search), to = ask.get('to');
await Promise.all(["800 40px 'Red Hat Display Variable'", "500 40px 'Hanken Grotesk Variable'", "700 40px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f)));
await load(document.querySelector('.tale')!);

if (to) {
  // Frame by frame to the script on this computer, so nothing is ever skipped.
  const send = async (time: number, n: number) => {
    await prepare(time);
    frame(g, time, SCENES);
    const picture = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.95));
    await fetch(`${to}/${ask.get('part')}/${n}`, { method: 'POST', mode: 'no-cors', body: picture.slice(0, picture.size, 'text/plain') });
  };
  try {
    const stills = ask.get('at')?.split(',').map(Number);
    if (stills) for (const [n, t] of stills.entries()) await send(t, n);
    else for (let n = Number(ask.get('from')); n < Number(ask.get('until')); n++) await send(n / FPS, n);
    await fetch(`${to}/${ask.get('part')}/done`, { method: 'POST', mode: 'no-cors' });
  } catch (e) { await fetch(`${to}/${ask.get('part')}/error`, { method: 'POST', mode: 'no-cors', body: String(e instanceof Error ? e.stack : e) }); }
} else {
  const start = performance.now() - Number(ask.get('t') ?? 0) * 1000;
  const tick = async () => { const time = ((performance.now() - start) / 1000) % LENGTH; await prepare(time); frame(g, time, SCENES); requestAnimationFrame(tick); };
  void tick();
}
