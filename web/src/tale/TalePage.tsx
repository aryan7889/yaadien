import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Brand } from '../components/Brand';
import { ExampleLink, StartLink } from '../components/StartLink';
import { useMotion } from '../story/dotHelpers.ts';
import { draw, readInk } from './draw.ts';
import { END, ramp, restingPlace, wordsAt } from './timeline.ts';
import './tale.css';

/** The people of the story are made up, and so is everything they say. */
const PEOPLE = {
  nani: { name: 'Nani', long: true, hair: 'grey', skin: 'skin' },
  papa: { name: 'Papa', long: false, hair: 'hair', skin: 'skin' },
  meera: { name: 'Meera', long: true, hair: 'hair', skin: 'skin' },
  kabir: { name: 'Kabir', long: false, hair: 'hair', skin: 'skin-2' },
};
type Who = keyof typeof PEOPLE;
const LINES: { who: Who; text: string }[] = [
  { who: 'nani', text: 'The whole street went dark just as I lit the first diya.' },
  { who: 'papa', text: 'I climbed up to the fuse box with a torch in my teeth.' },
  { who: 'meera', text: 'We counted stars from the roof. I got to two hundred.' },
  { who: 'kabir', text: 'Somebody was singing downstairs. I never found out who.' },
  { who: 'nani', text: 'That was your Nana. He only sang when he thought nobody could hear.' },
];

/** The speaker's picture and name, with the shape of a voice. */
function Speaker({ who, n }: { who: Who; n: number }) {
  const p = PEOPLE[who], v = (name: string) => `var(--t-${name})`;
  return (
    <span className="tale-speaker" style={{ '--voice': v(who) } as CSSProperties}>
      <svg className="tale-face" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" fill={v('wall')} />
        {p.long && <path d="M9 34C6 8 14 5 20 5s14 3 11 29Z" fill={v(p.hair)} />}
        <path d="M5 42c0-10 7-13 15-13s15 3 15 13Z" fill={v(who)} /><path d="M16 24h8v6c0 4-8 4-8 0Z" fill={v(p.skin)} />
        <ellipse cx="20" cy="19" rx="8" ry="9.500" fill={v(p.skin)} /><path d="M11 18C10 7 16 6 21 6c7 0 9 5 8 12-2-5-6-7-9-7-3 3-6 4-9 7Z" fill={v(p.hair)} />
      </svg>
      <b>{p.name}</b>
      <svg className="tale-voice" viewBox="0 0 96 20" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => { const h = 3 + Math.abs(Math.sin(i * 1.7 + n * 2) * Math.sin(i * 0.45 + n)) * 15; return <rect key={i} x={i * 4} y={10 - h / 2} width="2" height={h} rx="1" />; })}</svg>
    </span>
  );
}

function Words({ id, at, children }: { id: string; at: string; children: ReactNode }) {
  return <div className={`tale-words ${at}`} data-scene={id}>{children}</div>;
}
const Told = ({ n }: { n: number }) => <blockquote><Speaker who={LINES[n]!.who} n={n} /><p>{LINES[n]!.text}</p></blockquote>;

/** Nana's window, as the postcard draws it. */
const SungWindow = () => (
  <svg className="tale-window" viewBox="0 0 120 78" aria-hidden="true">
    <rect width="120" height="78" rx="4" fill="var(--t-wall)" /><rect x="34" y="10" width="52" height="58" fill="var(--t-lit)" />
    <path d="M40 68c1-13 9-17 20-17s18 4 19 17Z" fill="var(--t-nani)" /><ellipse cx="60" cy="40" rx="8" ry="10" fill="var(--t-skin-2)" /><path d="M51 39c-2-13 6-14 10-13 8 0 10 6 8 13-2-6-5-7-9-7s-7 1-9 7ZM55 44c2-3 4-2 5-1 1-1 3-2 5 1Z" fill="var(--t-grey)" />
    <path d="M95 34V20l8 4M104 50V38l7 3" fill="none" stroke="var(--t-flame)" strokeWidth="2" /><g fill="var(--t-flame)"><ellipse cx="92.500" cy="34" rx="3.200" ry="2.400" /><ellipse cx="101.500" cy="50" rx="3" ry="2.200" /></g>
  </svg>
);

/** The story of the app, told by scrolling: a power cut on Diwali night, and the four people who remember it. */
export function TalePage() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), { reduce } = useMotion();

  useEffect(() => {
    const el = root.current!, view = canvas.current!, stage = view.parentElement!, track = stage.parentElement!, g = view.getContext('2d')!, ink = readInk(el);
    const words = [...el.querySelectorAll<HTMLElement>('[data-scene]')], book = el.querySelector<HTMLElement>('.tale-book')!;
    let W = 0, H = 0, s = -1, raf = 0, last = 0, stale = true, seen = true, share = 1, slow = 0;
    const size = () => {
      W = stage.clientWidth; H = stage.clientHeight; stale = true;
      // Sharp, but never more than about two million points: weaker laptops and phones have to draw them all.
      const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.1e6 / (W * H || 1))) * share;
      view.width = Math.round(W * dpr); view.height = Math.round(H * dpr);
    };
    const goal = () => Math.min(END, Math.max(0, -track.getBoundingClientRect().top / (H || 1)));
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const step = now - last, dt = Math.min(250, step), to = reduce ? restingPlace(goal()) : goal(), before = s;
      last = now;
      // A device that cannot keep up gets a slightly softer picture instead of a jerky one.
      slow = step > 26 && step < 120 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && share > 0.6) { share -= 0.2; slow = 0; size(); }
      s = s < 0 || reduce ? to : s + (to - s) * (1 - Math.exp(-dt / 120));
      if (Math.abs(to - s) < 0.0004) s = to;
      if (!seen || (reduce && s === before && !stale)) return;
      draw(g, { W, H, s, time: reduce ? 1 : now / 1000, ink });
      if (s === before && !stale) return;
      stale = false;
      for (const w of words) {
        const o = wordsAt(w.dataset.scene!, s);
        w.style.opacity = o.toFixed(3);
        w.style.setProperty('--rise', reduce ? '0' : (1 - o).toFixed(3));
        w.toggleAttribute('data-off', o < 0.5);
      }
      book.style.setProperty('--come', (ramp(s, 12.35, 12.95) * (1 - ramp(s, 14.4, 14.9))).toFixed(3));
      book.style.setProperty('--open', ramp(s, 12.8, 13.3).toFixed(3));
    };
    const sizes = new ResizeObserver(size), sight = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; });
    sizes.observe(stage); sight.observe(track); size();
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); sizes.disconnect(); sight.disconnect(); };
  }, [reduce]);

  useEffect(() => { const old = document.title; document.title = 'The night the lights went out · Do Yaadein'; return () => { document.title = old; }; }, []);

  return (
    <div className="tale" ref={root}>
      <main>
        <section className="tale-track" style={{ height: `${(END + 1) * 100}svh` }}>
          <div className="tale-stage">
            <canvas ref={canvas} aria-hidden="true" />
            <header className="tale-nav"><Brand /><StartLink plain /></header>
            <Words id="hero" at="top"><h1>The night the lights went out</h1><p>One Diwali, one house, and four people who each remember it differently.</p><ChevronDown className="tale-down" aria-label="Scroll down" /></Words>
            <Words id="dark" at="left"><h2>Years later, each of them tells it.</h2><p>Alone, on their own phone, in their own words.</p></Words>
            <Words id="nani" at="left"><Told n={0} /></Words>
            <Words id="papa" at="right"><Told n={1} /></Words>
            <Words id="meera" at="top"><Told n={2} /></Words>
            <Words id="kabir" at="left"><Told n={3} /></Words>
            <Words id="sky" at="right"><h2>Do Yaadein lays their stories side by side.</h2><p>Now everyone can see the part they missed.</p></Words>
            <Words id="hush" at="right"><h2>Kabir never knew who was singing.</h2><p>Nani did.</p></Words>
            <Words id="missed" at="right"><Told n={4} /></Words>
            <Words id="card" at="left"><h2>That night comes back as a postcard.</h2><p>Every line keeps its speaker, and plays in their own real voice.</p></Words>
            <div className="tale-book" aria-hidden="true">
              <div className="tale-page">
                <h3>What we told</h3>
                <ul>{LINES.slice(0, 4).map((l, i) => <li key={i}><Speaker who={l.who} n={i} />{l.text}</li>)}</ul>
              </div>
              <div className="tale-cover">
                <div className="tale-front"><span>The night the lights went out</span><i /></div>
                <div className="tale-inside"><SungWindow /><h3>What Kabir missed</h3><p>{LINES[4]!.text}</p><Speaker who="nani" n={4} /></div>
              </div>
            </div>
            <Words id="part" at="top"><h2>Some words are for one person only.</h2><p>On a board, you speak once about everyone. Each person receives only their own part.</p></Words>
            <Words id="end" at="top"><h2>Who was there with you?</h2><p>Choose a memory, and let everyone tell it.</p><div className="tale-go"><StartLink /><ExampleLink /></div></Words>
          </div>
        </section>

        <section className="tale-how">
          <h2>How your family tells one</h2>
          <ol>
            <li><h3>Choose the memory</h3><p>A festival, a journey, an ordinary Sunday. Add the people who were there and send each of them a private link.</p></li>
            <li><h3>Everyone records alone</h3><p>Each person tells the whole story on their own phone, before hearing anybody else’s.</p></li>
            <li><h3>See what you missed</h3><p>Read the stories side by side, open the postcards, and hear every line in the voice that said it.</p></li>
          </ol>
          <p className="tale-note">In a memory conversation, everyone who takes part can hear all the recordings. The family in this story is made up.</p>
        </section>
      </main>
    </div>
  );
}
