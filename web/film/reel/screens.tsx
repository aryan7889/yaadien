/** The app's own pages on a phone, for the reel. These are the real parts of the app; only the family and what they say are made up. */
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/tokens.css';
import '../../src/styles/studio.css';
import '../../src/styles/controls.css';
import type { Board, BoardNote, Conversation, Member, Photo, Postcard, ProvedPoint } from '../../src/api';
import { MissedBoard } from '../../src/board/MissedBoard';
import { ConversationControls } from '../../src/components/ConversationControls';
import { ListLink, Page } from '../../src/pages/Page';
import { Backdrop } from '../../src/scene/Backdrop';
import { Album } from '../../src/scrapbook/Album';
import { Scrapbook } from '../../src/scrapbook/Scrapbook';
import { StoryPage } from '../../src/story/StoryPage';
import { kabir, maa, nani, papa, pretend } from '../stages';
import { SCREENS, type ScreenId } from './screens.ts';

const id = (new URLSearchParams(location.search).get('scene') ?? 'tell') as ScreenId, base = '/film/plates/reel/photos/';
const people = [maa, papa, nani, kabir], picture = (name: string, by: Member, caption: string): Photo => ({ id: name, added_by: by.id, caption, width: 1080, height: 810, url: `${base}${name}.jpg`, small_url: `${base}${name}.jpg` });
const photos = [picture('mangoes', maa, 'The old tree'), picture('kitchen', maa, 'Dal on the fire'), picture('papa', papa, 'After the climb'), picture('family', nani, 'All of us')];
const room: Conversation = { id: 'reel', type: 'memory', title: 'The first mango', question: 'What happened when the first mango was ripe?', status: 'ready', created_at: Date.UTC(2026, 4, 17, 12) / 1000, comparison: 'ready', me: 'kabir', is_host: false, locked: false, members: people, public: false, limits: null, photos };
const told: Record<string, string[]> = {
  maa: ['The first mango was ripe this morning.', 'Papa climbed the tree himself.', 'We kept the biggest one for Kabir.', 'The whole house smelled of mangoes.'],
  papa: ['I told them the ladder was safe.', 'I picked twenty mangoes.'], nani: ['There were six. I counted.', 'He would not come down.'], kabir: ['I only heard that the mangoes were ripe.'],
};
const levels = Array.from({ length: 48 }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43)));
const card = (m: Member): Postcard => ({ recording_id: `r-${m.id}`, member_id: m.id, title: 'The first mango', full_url: '', levels, design: null, points: told[m.id]!.map((text, i) => ({ ref: `${m.id}${i}`, text, clip_url: `/${m.id}${i}` })), scrapbook: Object.fromEntries(told[m.id]!.map((_, i) => [`${m.id}${i}`, { page: i < 2 ? 'memories' : 'remember', drawings: [] }])) as Postcard['scrapbook'] });

const point = (key: string, by: Member, text: string, at: number, before: string, after: string): ProvedPoint => ({ id: key, member_id: by.id, text, clip_url: `/${key}`, start_sec: at, excerpt: [{ text: before, said: false }, { text, said: true }, { text: after, said: false }].filter((s) => s.text) });
const note = (key: string, kind: BoardNote['kind'], points: ProvedPoint[]): BoardNote => ({ key, kind, text: points[0]!.text, important: false, points, between: null, ask: null, mark: null });
const board: Board = { included: true, notes: [
  note('kept', 'missed', [point('p1', maa, 'We kept the biggest one for Kabir.', 42, 'Everyone wanted to cut it.', 'It is waiting on the shelf.')]),
  note('count', 'different', [point('p2', papa, 'I picked twenty mangoes.', 18, '', ''), point('p3', nani, 'There were six. I counted.', 11, '', '')]),
  note('climb', 'missed', [point('p4', maa, 'Papa climbed the tree himself.', 16, '', '')]),
  note('down', 'detail', [point('p5', nani, 'He would not come down.', 27, '', '')]),
] };

let time = -0.6;
const said = `${told.maa![0]} ${told.maa![1]} He would not come down.`.split(' '), level = () => (time > 0 ? 0.3 + 0.55 * Math.abs(Math.sin(time * 7.3) * Math.cos(time * 3.1)) : 0.03), nothing = () => {};
function Telling() {
  const [count, set] = useState(0); useEffect(() => { const timer = setInterval(() => set(Math.max(0, Math.min(said.length, Math.floor((time + 0.5) / 0.135)))), 15); return () => clearInterval(timer); }, []);
  return <div className="room" data-type="memory"><div className="studio"><Page night={false} title={room.title} action={<ListLink />}><main>
    <Backdrop getLevel={level} photos={photos} />
    <StoryPage state={{ status: 'live', muted: false, segments: [], live: count ? { id: 'one', speakerId: 'maa', startMs: 0, stable: said.slice(0, count).join(' '), tentative: '' } : null }} mood="listening" getLevel={level} topic={room.question} problem={null} wordsWork question={null} welcome={null} review={null} />
    <div className="deck" data-solo="true"><ConversationControls status="live" muted={false} getElapsed={() => (time + 34) * 1000} onStart={nothing} onPause={nothing} onResume={nothing} onToggleMute={nothing} onEnd={nothing} onReset={nothing} /></div>
  </main></Page></div></div>;
}
pretend(); const asked = window.fetch; window.fetch = async (to, init) => (typeof to === 'string' && to.includes('/board/') ? new Response(JSON.stringify(board), { headers: { 'Content-Type': 'application/json' } }) : asked(to, init));
const inside = { tell: () => <Telling />, card: () => <main className="cards-page"><Scrapbook room={room} member={maa} card={card(maa)} /></main>, missed: () => <main className="cards-page"><section className="cards"><MissedBoard room={room} member={kabir} cards={[]} say={(s) => s} /></section></main>, album: () => <main className="cards-page"><Album room={room} cards={people.map(card)} /></main> }[id];
createRoot(document.getElementById('root')!).render(id === 'tell' ? inside() : <Page title={room.title} action={<ListLink />}>{inside()}</Page>);

const press = (css: string, n = 0) => () => document.querySelectorAll<HTMLElement>(css)[n]?.click();
const DEEDS: Record<ScreenId, [number, () => void][]> = {
  tell: [], card: [[0.35, press('.sb-step', 1)], [1.15, press('[data-current="true"] .voice')]],
  missed: [[0.75, press('[data-note="kept"] h3 button')], [1.25, press('.mb-open .voice')]], album: [-0.5, 0.15, 0.65, 1.15].map((at) => [at, press('.sb-step', 1)]),
};
let shown = 0;
window.go = async (frame) => { for (; shown < frame; shown++) { const before = time; time = -0.6 + (shown + 1) / 60; DEEDS[id].forEach(([at, deed]) => { if (before < at && time >= at) deed(); }); await window.step(1000 / 60); } };
await document.fonts.ready; await window.settle(40);
// The reel uses the project's new name.
document.querySelectorAll('.brand span').forEach((e) => { e.textContent = 'Yaadien'; });
window.scrollTo(0, SCREENS[id].scroll); window.ready = true;
