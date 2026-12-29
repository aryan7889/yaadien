/** The app's own recording page and postcard, with a made-up family, for the film. Nothing here is drawn again: these are the real parts. */
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles/tokens.css';
import '../src/styles/studio.css';
import '../src/styles/controls.css';
import type { Conversation, Photo, Postcard } from '../src/api';
import { ConversationControls } from '../src/components/ConversationControls';
import boat from '../src/data/media/houseboat.svg';
import train from '../src/data/media/station.svg';
import hills from '../src/data/media/tea-hills.svg';
import { ListLink, Page } from '../src/pages/Page';
import { Backdrop } from '../src/scene/Backdrop';
import { Scrapbook } from '../src/scrapbook/Scrapbook';
import { StoryPage } from '../src/story/StoryPage';
import { PLATES, type PlateId } from './plates.ts';
import { load, photo } from './scenes.ts';
import { DEEDS as MORE, kabir, meera, nani, papa, pretend, screen, type Deed } from './stages';

declare global { interface Window { step(ms: number): Promise<void>; settle(n?: number): Promise<void>; go(frame: number): Promise<void>; ready: boolean; spots: Record<string, number[]> } }
const id = (new URLSearchParams(location.search).get('scene') ?? 'paper') as PlateId, { from } = PLATES[id];

await load(document.querySelector('.tale')!);
const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 660;
photo(canvas.getContext('2d')!, 3, 0, 0, 900, 660);
const house = canvas.toDataURL('image/jpeg', 0.95);

const members = [meera, nani, papa, kabir];
const picture = (id: string, by: string, url: string, caption = '', width = 4, height = 3): Photo => ({ id, added_by: by, caption, width, height, url, small_url: url });
const room: Conversation = {
  id: 'film', type: 'memory', title: 'The night the lights went out', question: 'What do you remember of the Diwali when the lights went out?', status: 'ready', created_at: Date.UTC(2026, 10, 8, 14) / 1000, comparison: 'ready',
  me: 'meera', is_host: false, locked: false, members, public: false, limits: null,
  photos: [picture('house', 'meera', house, 'Our house', 900, 660), picture('hills', 'meera', hills), picture('boat', 'nani', boat), picture('train', 'papa', train)],
};
const told = ['We went up to the roof and counted the stars.', 'Then somebody began to sing downstairs.', 'Papa held a torch in his teeth.', 'I counted two hundred stars, and then I lost my place.', 'Nobody wanted the lights to come back.'];
const card: Postcard = {
  recording_id: 'r-meera', member_id: 'meera', title: 'Two hundred stars', full_url: '', levels: Array.from({ length: 48 }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43))),
  points: told.map((text, i) => ({ ref: `p${i}`, text, clip_url: '' })), scrapbook: Object.fromEntries(told.map((_, i) => [`p${i}`, { page: i < 3 ? 'memories' : 'remember', drawings: [] }])) as Postcard['scrapbook'], design: null,
};

let time: number = from; // seconds in the scene
const speaking = () => time > 0.7 && time < 4.6;
const level = () => (speaking() ? 0.3 + 0.55 * Math.abs(Math.sin(time * 7.3) * Math.cos(time * 3.1)) : 0.03);
const words = `${told[0]} ${told[1]}`.split(' ');

function Recording() {
  const [now, setNow] = useState({ count: 0, mood: 'listening' as 'listening' | 'processing' | 'speaking', question: null as string | null });
  useEffect(() => { const timer = setInterval(() => {
    const count = Math.max(0, Math.min(words.length, Math.floor((time - 0.5) / 0.245))), mood = time < 4.9 ? 'listening' : time < 5.6 ? 'processing' : 'speaking';
    setNow((old) => (old.count === count && old.mood === mood ? old : { count, mood, question: time >= 5.6 ? 'What were they singing?' : null }));
  }, 15); return () => clearInterval(timer); }, []);
  const live = now.count ? { id: 'one', speakerId: 'meera', startMs: 0, stable: words.slice(0, now.count).join(' '), tentative: '' } : null;
  return (
    <div className="room" data-type="memory"><div className="studio">
      <Page night={false} title={room.title} action={<><span className="room-type">Memory conversation</span><ListLink /></>}>
        <main>
          <Backdrop getLevel={level} photos={room.photos} />
          <StoryPage state={{ status: 'live', muted: false, segments: [], live }} mood={now.mood} getLevel={level} topic={room.question} problem={null} wordsWork question={now.question} welcome={null} review={null} />
          <div className="deck" data-solo="true">
            <ConversationControls status="live" muted={false} getElapsed={elapsed} onStart={nothing} onPause={nothing} onResume={nothing} onToggleMute={nothing} onEnd={nothing} onReset={nothing} />
          </div>
        </main>
      </Page>
    </div></div>
  );
}
const nothing = () => {}, elapsed = () => Math.max(0, time + 12) * 1000;

/** What a person does with the postcard, in seconds: turn, turn, listen, download. */
const press = (find: () => HTMLElement | null | undefined) => () => find()?.click();
const next = press(() => document.querySelectorAll<HTMLElement>('.sb-step')[1]);
const FIRST: Partial<Record<PlateId, [number, () => void][]>> = { book: [[1.4, next], [3.9, next],
  [3.8, () => document.querySelector('[data-current="true"] audio')?.dispatchEvent(new Event('pause'))],
  [2.7, () => document.querySelector('[data-current="true"] audio')?.dispatchEvent(new Event('play'))],
  [7.9, () => { window.fetch = () => new Promise(() => {}); document.querySelector<HTMLElement>('.sb-download')?.click(); }]] };
window.spots = {};
const act = ([, name, find, look]: Deed) => {
  const el = find(); if (!el) throw new Error(`${id}: ${name} is not on the page`);
  const b = el.getBoundingClientRect(); window.spots[name] = [b.x, b.y, b.width, b.height].map(Math.round);
  if (!look) el.click();
};
const deeds = [...(FIRST[id] ?? []), ...(MORE[id] ?? []).map((d): [number, () => void] => [d[0], () => act(d)])];

if (id !== 'paper' && id !== 'book') pretend();
createRoot(document.getElementById('root')!).render(id === 'book' ? <Page title={room.title} action={<ListLink />}><main className="cards-page"><Scrapbook room={room} member={members[0]!} card={card} /></main></Page>
  : id === 'paper' ? <Recording /> : screen(id, () => time, room.photos, card));

let shown = 0;
/** Moves on to a frame, counted from the lead. */
window.go = async (frame) => {
  for (; shown < frame; shown++) {
    const before = time; time = from + (shown + 1) / 60;
    deeds.forEach(([at, deed]) => { if (before < at && time >= at) deed(); });
    await window.step(1000 / 60);
  }
};
await document.fonts.ready;
await window.settle(40);
window.ready = true;
