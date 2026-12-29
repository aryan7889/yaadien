/** More of the app's own screens for the film: the corkboard, the reading languages, boards, private cards and Our Day. The family is made up,
 *  and nothing is asked from a server: the answers are below. */
import { useEffect, useState, type ReactNode } from 'react';
import type { Board, BoardLine, BoardMessage, BoardNote, Conversation, DayStory, Hears, Member, Photo, Postcard, PrivateCard, ProvedPoint } from '../src/api';
import { MissedBoard } from '../src/board/MissedBoard';
import { ReadIn } from '../src/components/Reading';
import { SendAll } from '../src/components/SendAll';
import { WhoCanHear } from '../src/components/WhoCanHear';
import { dayOf } from '../src/engine/days';
import { BoardNotes } from '../src/pages/BoardNotes';
import { DayCard } from '../src/pages/DayStories';
import { ListLink, Page } from '../src/pages/Page';
import { Backdrop } from '../src/scene/Backdrop';
import { PrivateScrapbook } from '../src/scrapbook/Private';
import { Scrapbook } from '../src/scrapbook/Scrapbook';
import { StoryPage } from '../src/story/StoryPage';

export const member = (id: string, name: string, portrait: number): Member => ({ id, person: { id, name, relation: '', portrait, photo_url: null }, joined: true, status: 'ready', recording: { id: `r-${id}`, status: 'ready', error: null, duration_sec: 94, playable: true, can_retry: false } });
export const [meera, nani, papa, kabir, maa, rohan, ananya] = [member('meera', 'Meera', 0), member('nani', 'Nani', 5), member('papa', 'Papa', 1), member('kabir', 'Kabir', 3), member('maa', 'Maa', 2), member('rohan', 'Rohan', 4), member('ananya', 'Ananya', 0)] as [Member, Member, Member, Member, Member, Member, Member];
const place = (room: Partial<Conversation>): Conversation => ({ id: 'film', type: 'memory', title: '', question: '', status: 'ready', created_at: Date.UTC(2026, 10, 8, 14) / 1000, comparison: 'ready', me: '', is_host: false, locked: false, members: [], public: false, limits: null, photos: [], ...room });
const list = <ListLink />;
/** Tells a screen the film's time. */
function useTime(now: () => number) { const [t, set] = useState(now); useEffect(() => { const timer = setInterval(() => set(now()), 15); return () => clearInterval(timer); }, [now]); return t; }

/* ---------- what was missed ---------- */
const point = (id: string, by: Member, text: string, at: number, before: string, after: string): ProvedPoint => ({ id, member_id: by.id, text, clip_url: `/${id}`, start_sec: at, excerpt: [{ text: before, said: false }, { text, said: true }, { text: after, said: false }].filter((s) => s.text) });
const note = (key: string, kind: BoardNote['kind'], points: ProvedPoint[], more: Partial<BoardNote> = {}): BoardNote => ({ key, kind, text: points[0]!.text, important: false, points, between: null, ask: null, mark: null, ...more });
const own = (id: string, text: string) => ({ id, member_id: 'kabir', text, clip_url: `/${id}` });
const missed: Board = { included: true, notes: [
  note('song', 'missed', [point('p1', nani, 'That was your Nana singing downstairs.', 48, 'The whole lane was dark.', 'He only sang when he thought nobody could hear.')]),
  note('clock', 'different', [point('p2', papa, 'It was nine o’clock when the lights went.', 12, '', 'I went straight to the fuse box.'), point('p3', meera, 'It was past ten, we were already on the roof.', 9, '', 'That is why we saw the stars.')]),
  note('stars', 'gap', [point('p4', meera, 'We counted two hundred stars.', 31, 'We went up to the roof.', 'Then I lost my place.')], { between: { member_id: 'kabir', before: own('k1', 'All the lights went out.'), after: own('k2', 'Then I heard someone singing.') } }),
  note('never', 'open', [point('p5', nani, 'He never sang that song again.', 71, 'I asked him for it every Diwali.', '')], { ask: 'why' }),
  note('torch', 'detail', [point('p6', papa, 'I held the torch in my teeth.', 26, 'Both my hands were full of wires.', '')]),
  note('diya', 'missed', [point('p7', nani, 'I lit the first diya at the door.', 20, 'I did not wait for the lights.', 'Then the neighbours did the same.')]),
] };

/* ---------- a board, and one card from it ---------- */
const line = (id: string, text: string, to: Member | null): BoardLine => ({ id, text, people: to ? [to.id] : [], has: to ? [to.id] : [], status: to ? 'delivered' : 'held', why: to ? '' : 'unclear', named: '', clip_url: `/${id}` });
let lines = [line('l1', 'Meera, your calls make my whole week.', meera), line('l2', 'Kabir, thank you for fixing the old radio.', kabir), line('l3', 'You always make me laugh.', null), line('l4', 'Rohan, you never forget a birthday.', rohan)];
const at = Date.UTC(2026, 10, 9, 14) / 1000;
const messages = (): BoardMessage[] => [{ id: 'n1', created_at: at, status: 'ready', error: null, held: lines.filter((l) => l.status === 'held').length, playable: false, can_retry: false, unsent: 0 }];
const card: PrivateCard = { id: 'from-maa', conversation_id: 'film', title: 'For everyone at home', type: 'family', mine: true, sender: maa.person, receiver: kabir.person, new: false, at, design: null, shared: false, not_shared: 0,
  lines: [{ id: 'l2', text: 'Kabir, thank you for fixing the old radio.', to_everyone: false, clip_url: '/l2' }, { id: 'l3', text: 'You always make me laugh.', to_everyone: false, clip_url: '/l3' }] };
const work = ([['w1', 'Your demo won the whole room.', ananya], ['w2', 'Your notes are clear, every single week.', rohan], ['w3', 'You stayed calm on a hard call.', kabir], ['w4', 'You trained two new people.', meera]] as const).map(([id, text, to]) => ({ ...line(id, text, to), has: [], status: 'ready' as const }));

/* ---------- our day ---------- */
const today = (hour: number, minute: number) => new Date().setHours(hour, minute, 0, 0) / 1000;
const story = (id: string, by: Member, title: string, created_at: number, points: string[], more: Partial<DayStory> = {}): DayStory => ({ id, member_id: by.id, created_at, status: 'ready', title, duration_sec: 41, audio_url: `/${id}`, heard_by: 'everyone', points: points.map((text, i) => ({ id: `${id}${i}`, text, clip_url: `/${id}${i}` })), ...more });
const stories = [
  story('s1', ananya, 'The class play', today(17, 10), ['I forgot one line, and nobody noticed.']),
  story('s2', kabir, 'A new friend', today(18, 25), ['He shared his lunch with me.']),
  story('s3', rohan, 'The last-minute goal', today(19, 40), ['We were one goal down.', 'I scored in the very last minute.'], { heard_by: 'me', question: { text: 'What did you do right after the goal?', said: 'I scored in the very last minute.' } }),
];

/** The app asks its server; here it gets the made-up answers. */
const answer = (path: string, init?: RequestInit): unknown => {
  const sent = typeof init?.body === 'string' ? JSON.parse(init.body) as { key?: string; mark?: BoardNote['mark']; people?: string[] } : {};
  if (path.endsWith('/marks')) { missed.notes = missed.notes.map((n) => (n.key === sent.key ? { ...n, mark: sent.mark! } : n)); return { key: sent.key }; }
  if (path.includes('/board/')) return missed;
  if (path.startsWith('/api/lines/')) { lines = lines.map((l) => (path.endsWith(l.id) ? { ...l, people: sent.people!, has: sent.people!, status: 'delivered' } : l)); return { id: '' }; }
  if (path.endsWith('/lines')) return lines;
  if (path.endsWith('/notes')) return messages();
  if (path.endsWith('/stories')) return stories;
  return {};
};
export function pretend() {
  const real = window.fetch.bind(window);
  window.fetch = async (to, init) => (typeof to === 'string' && to.startsWith('/api') ? new Response(JSON.stringify(answer(to, init)), { headers: { 'Content-Type': 'application/json' } }) : real(to, init));
  // There is no sound to play, so the players are told that it plays. One story lasts a moment: the film shows a whole evening in seconds.
  const since = new Map<HTMLMediaElement, number>(), p = HTMLMediaElement.prototype, FAST = 41 / 1.3;
  p.play = function () { since.set(this, performance.now()); this.dispatchEvent(new Event('play')); return Promise.resolve(); };
  p.pause = function () { if (since.delete(this)) this.dispatchEvent(new Event('pause')); };
  Object.defineProperty(p, 'currentTime', { get(this: HTMLMediaElement) { return since.has(this) ? Math.min(41, (performance.now() - since.get(this)!) / 1000 * FAST) : 0; }, set() {} });
  setInterval(() => since.forEach((_, a) => { if (!a.closest('.play-all')) return; a.dispatchEvent(new Event('timeupdate')); if (a.currentTime >= 41 && a.src && !a.src.endsWith('/s3')) a.dispatchEvent(new Event('ended')); }), 15);
}

/* ---------- the screens ---------- */
const Cards = ({ title, children, className = 'cards-page' }: { title: string; children: ReactNode; className?: string }) => <Page title={title} action={list}><main className={className}>{children}</main></Page>;
const same = (text: string) => text;

function Languages({ now, photos, base }: { now(): number; photos: Photo[]; base: Postcard }) {
  const t = useTime(now), said = [['en-IN', 'We counted the stars from the roof.'], ['hi-IN', 'हमने छत से तारे गिने।'], ['bn-IN', 'আমরা ছাদ থেকে তারা গুনেছিলাম।'], ['gu-IN', 'અમે છત પરથી તારા ગણ્યા.'], ['mr-IN', 'आम्ही छतावरून तारे मोजले.']] as const;
  const n = [1.5, 2.7, 3.9, 5.1].filter((x) => t >= x).length, [language, text] = said[n]!;
  const room = place({ title: 'The night the lights went out', me: 'meera', members: [meera, nani, papa, kabir], photos });
  return <Cards title={room.title}><section className="cards"><div className="steps"><ReadIn reading={{ language, original: false, held: 0, state: 'ready', problem: '', choose() {}, toggle() {}, say: same }} /></div>
    <Scrapbook room={room} member={meera} card={{ ...base, points: [{ ref: 'p0', text, clip_url: '/p0' }] }} /></section></Cards>;
}
function Choosing() {
  const [hears, setHears] = useState<Hears>({ everyone: false, listeners: [] }), room = place({ type: 'day', title: 'Our Day', me: 'rohan', members: [rohan, maa, ananya, papa] }), quiet = () => 0.02;
  return (
    <div className="room" data-type="day"><div className="studio"><Page night={false} title="Our Day" action={list}><main>
      <Backdrop getLevel={quiet} photos={null} />
      <StoryPage state={{ status: 'ended', muted: false, segments: [], live: null }} mood="idle" getLevel={quiet} topic="How was your day?" problem={null} wordsWork question={null} welcome={null} review={
        <section className="story-card"><WhoCanHear people={room.members.slice(1)} value={hears} onChange={setHears} />
          <div className="story-actions"><button type="button" className="btn primary" disabled={!hears.listeners.length}>Save my story</button></div></section>} />
      <div className="deck" data-solo="true" />
    </main></Page></div></div>
  );
}
export function screen(id: string, now: () => number, photos: Photo[], base: Postcard): ReactNode {
  const night = place({ title: 'The night the lights went out', me: 'kabir', members: [kabir, nani, papa, meera], photos: photos.slice(0, 1) });
  const home = place({ type: 'family', title: 'For everyone at home', me: 'maa', is_host: true, members: [maa, meera, kabir, rohan] });
  switch (id) {
    case 'missed': return <Cards title={night.title}><section className="cards"><MissedBoard room={night} member={kabir} cards={[]} say={same} /></section></Cards>;
    case 'words': return <Languages now={now} photos={[photos[3]!, photos[0]!]} base={base} />;
    case 'sort': return <Cards title={home.title}><BoardNotes room={home} onAddPerson={() => {}} /></Cards>;
    case 'card': return <Cards title={home.title} className="card-page"><PrivateScrapbook card={card} /></Cards>;
    case 'send': return <Cards title="June feedback"><section className="cards notes"><h2>Your notes</h2><details className="note" open><summary><strong>June feedback</strong><span data-held="true">Not sent yet</span></summary><SendAll lines={work} people={[ananya, rohan, kabir, meera].map((m) => m.person)} onSend={() => new Promise(() => {})} /></details></section></Cards>;
    case 'hears': return <Choosing />;
    default: return <Cards title="Our Day"><DayCard room={place({ type: 'day', title: 'Our Day', me: 'maa', members: [maa, ananya, kabir, rohan] })} day={dayOf(today(18, 0))} /></Cards>;
  }
}

const all = (css: string, n = 0) => () => document.querySelectorAll<HTMLElement>(css)[n];
const says = (css: string, text: string) => () => [...document.querySelectorAll<HTMLElement>(css)].find((e) => e.textContent!.includes(text));
const pin = (key: string) => all(`[data-note="${key}"] h3 button`);
export type Deed = [at: number, name: string, find: () => HTMLElement | null | undefined, look?: 'look'];
/** What a person does on each screen: when, a name for the film, and where. 'look' only writes down where something is. */
export const DEEDS: Record<string, Deed[]> = {
  missed: [
    [4.5, 'board', all('.mb-frame'), 'look'], [4.5, 'title', all('.mb-title'), 'look'], [4.5, 'song', all('[data-note="song"]'), 'look'], [4.5, 'clock', all('[data-note="clock"]'), 'look'], [4.5, 'stars', all('[data-note="stars"]'), 'look'], [4.5, 'never', all('[data-note="never"]'), 'look'],
    [7, 'open1', pin('song')], [7.8, 'paper1', all('.mb-open'), 'look'], [7.8, 'who1', all('.mb-open .mb-who'), 'look'], [7.8, 'words1', all('.mb-open blockquote'), 'look'], [7.8, 'sure1', all('.mb-open .mb-sure'), 'look'],
    [8.7, 'voice1', all('.mb-open .voice')], [11.7, 'mark1', all('.mb-mark')], [12.7, 'close1', all('.mb-close')],
    [14, 'open2', pin('clock')], [14.8, 'paper2', all('.mb-open'), 'look'], [14.8, 'one2', all('.mb-voices li', 0), 'look'], [14.8, 'two2', all('.mb-voices li', 1), 'look'], [14.8, 'sure2', all('.mb-open .mb-sure'), 'look'], [17, 'close2', all('.mb-close')],
    [17.9, 'open3', pin('stars')], [18.6, 'paper3', all('.mb-open'), 'look'], [18.6, 'line3', all('.mb-open .mb-line'), 'look'], [20.3, 'close3', all('.mb-close')],
    [21.2, 'open4', pin('never')], [21.9, 'paper4', all('.mb-open'), 'look'], [21.9, 'ask4', all('.mb-open h2'), 'look'], [21.9, 'sure4', all('.mb-open .mb-sure'), 'look'],
  ],
  words: [[-0.45, 'next', all('.sb-step', 1)], [0.6, 'read', all('.read-in select'), 'look'], [0.6, 'note', all('[data-current="true"] .sb-note'), 'look'], [0.6, 'book', all('.sb-book'), 'look'], [0.9, 'voice', all('[data-current="true"] .voice')]],
  sort: [[0, 'list', all('.sorted'), 'look'], ...[0, 1, 2, 3].map((n): Deed => [0, `line${n}`, all('.sorted > li', n), 'look']), [1.7, 'voice', all('.sorted .voice', 1)], [3.9, 'choose', says('.sorted .btn', 'Choose')], [4.4, 'box', all('.modal-body'), 'look'], [5.3, 'kabir', says('.picker button', 'Kabir')], [6.3, 'send', says('.modal-actions .btn', 'Send')]],
  card: [[7.7, 'book', all('.sb-book'), 'look'], [9.7, 'next', all('.sb-step', 1)], [11.2, 'voice', all('[data-current="true"] .voice')]],
  send: [[0, 'cards', all('.send-cards'), 'look'], ...[0, 1, 2, 3].map((n): Deed => [1.1 + n * 0.55, `check${n}`, all('.send-check input', n)]), [3.9, 'send', all('.send-end .btn')]],
  hears: [[0, 'sheet', all('.sheet'), 'look'], [1.8, 'maa', says('.picker button', 'Maa')], [1.9, 'private', all('.hears-way'), 'look'], [3.5, 'save', says('.story-actions .btn', 'Save')]],
  today: [[4.8, 'player', all('.play-all'), 'look'], [5.8, 'play', says('.play-all .btn', 'Play all')], ...[0, 1, 2].map((n): Deed => [6.2, `story${n}`, all('.day-story', n), 'look']), [6.2, 'ask', all('.day-ask'), 'look'], [6.2, 'said', all('.day-because'), 'look']],
};
