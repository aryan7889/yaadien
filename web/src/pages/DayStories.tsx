import { ArrowLeft, ArrowRight, Lock, MessageCircleQuestion, Trash2, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, messageOf, type Conversation, type DayStory, type Hears } from '../api';
import { Modal } from '../components/Modal';
import { PlayAll } from '../components/PlayAll';
import { Portrait } from '../components/Portrait';
import { VoiceButton } from '../components/VoiceButton';
import { isClear, namesOf, WhoCanHear } from '../components/WhoCanHear';
import { byDay, dayName } from '../engine/days';
import { dayPath, Link, roomPath } from '../router';
import { asParticipant } from './people';

const when = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** My own stories and the ones I may hear. The server never mentions any other story. */
function useStories(room: Conversation) {
  const [stories, setStories] = useState<DayStory[]>();
  const [problem, setProblem] = useState('');
  const load = () => api.dayStories(room.id).then((s) => { setStories(s); setProblem(''); }, (e: unknown) => setProblem(messageOf(e)));
  // The room refreshes every few seconds, and the stories with it.
  useEffect(() => { void load(); }, [room]);
  return { stories, load, trouble: problem && <p className="form-problem" role="alert">{problem}</p> };
}

/** Our Day, in the room: one line for each day that leads to its card. */
export function Days({ room }: { room: Conversation }) {
  const { stories, trouble } = useStories(room);
  // The day of a story I just saved comes into view.
  const heading = useRef<HTMLHeadingElement>(null);
  const known = useRef<number | null>(null);
  const mine = stories?.filter((s) => s.mine).length;
  useEffect(() => {
    if (mine === undefined) return;
    if (known.current !== null && mine > known.current) heading.current?.scrollIntoView({ behavior: 'smooth' });
    known.current = mine;
  }, [mine]);

  return (
    <section className="cards notes" aria-labelledby="stories-title">
      <h2 id="stories-title" ref={heading}>Days</h2>
      <p>One card for each day, with your own stories and the ones others let you hear.</p>
      {trouble}
      {stories?.length === 0 && <p>None yet. Record the first one above.</p>}
      <ul className="days">
        {stories && byDay(stories).map(({ day, stories: told }) => {
          const ready = told.filter((s) => s.status === 'ready').length, own = told.find((s) => s.status !== 'ready');
          return (
            <li key={day}>
              <Link href={dayPath(room.id, day)}>
                <span className="to-cards-faces" aria-hidden="true">
                  {room.members.filter((m) => told.some((s) => s.member_id === m.id)).slice(0, 5).map((m) => <span key={m.id}><Portrait person={asParticipant(m)} /></span>)}
                </span>
                <span className="days-text">
                  <strong>{dayName(day)}</strong>
                  <span>{ready > 0 && `${ready} ${ready === 1 ? 'story' : 'stories'}`}{ready > 0 && own && ', '}{own && (own.status === 'failed' ? 'your story is not ready' : 'your story is being prepared')}</span>
                </span>
                <ArrowRight size={20} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The card of one day. Play all plays what the others told; my own stories are here to look after. */
export function DayCard({ room, day }: { room: Conversation; day: string }) {
  const { stories, load, trouble } = useStories(room);
  const [playing, setPlaying] = useState<string | null>(null);
  const told = stories && (byDay(stories).find((d) => d.day === day)?.stories ?? []);
  return (
    <section className="cards" aria-labelledby="day-title">
      <Link className="btn small" href={roomPath(room.id)}><ArrowLeft size={16} aria-hidden="true" /> All days</Link>
      <h2 id="day-title">{dayName(day)}</h2>
      {trouble}
      {told?.length === 0 && <p>There is no story here for you.</p>}
      {told && <PlayAll stories={told.filter((s) => !s.mine && s.audio_url)} people={room.members} onPlaying={setPlaying} />}
      {told?.map((s) => <Story key={s.id} story={s} room={room} speaking={playing === s.id} onChanged={load} />)}
    </section>
  );
}

function Story({ story, room, speaking, onChanged }: { story: DayStory; room: Conversation; speaking: boolean; onChanged(): Promise<unknown> }) {
  const [asking, setAsking] = useState<'delete' | 'hears' | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const { mine, status } = story;
  const speaker = room.members.find((m) => m.id === story.member_id);
  if (!speaker) return null; // someone joined a moment ago; the room knows them after its next refresh
  const { name } = speaker.person;
  const others = room.members.filter((m) => m.id !== room.me);

  const run = async (work: () => Promise<unknown>) => {
    setProblem('');
    setBusy(true);
    try { await work(); await onChanged(); } catch (e) { setProblem(messageOf(e)); }
    setBusy(false);
  };
  const heard = story.heard_by === 'everyone' ? 'Everyone here can hear this'
    : mine ? `Only ${namesOf(mine.listeners, others) || 'you'} can hear this`
      : story.heard_by === 'me' ? 'Only for you' : `Only for the people ${name} chose`;
  return (
    <article className="day-story" data-speaking={speaking} aria-label={`${mine ? 'Your' : `${name}’s`} story, ${when(story.created_at)}`}>
      <header>
        <span className="plain-face"><Portrait person={asParticipant(speaker)} /></span>
        <div>
          <h3>{mine ? `${name} (you)` : name}</h3>
          <p>{when(story.created_at)}</p>
        </div>
        <p className="day-heard" data-private={story.heard_by !== 'everyone'}>
          {story.heard_by === 'everyone' ? <Users size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />} {heard}
        </p>
      </header>
      {story.title && <h4 dir="auto">{story.title}</h4>}
      {status === 'processing' && <p role="status">Finding the points in your story. This takes a minute or two. You can close this page. Others can hear it when it is ready.</p>}
      {status === 'failed' && <p role="status">{mine?.error} Nobody else can hear it yet.{mine?.can_retry && ' Try once more, or delete it and record again.'}</p>}
      {story.audio_url && <VoiceButton src={story.audio_url} label={`${name}’s whole story`} text={['Play the whole story', 'Pause']} />}
      {story.points.length > 0 && (
        <ul>{story.points.map((p) => <li key={p.id}><VoiceButton src={p.clip_url} label={`${name}, ${p.text}`} /><p dir="auto">{p.text}</p></li>)}</ul>
      )}
      {story.question && (
        <section className="day-ask" aria-label={`Ask ${name}`}>
          <MessageCircleQuestion size={24} aria-hidden="true" />
          <div>
            <h4>Ask {name}</h4>
            <p dir="auto">{story.question.text}</p>
            <p className="day-because">Because {name} said: <q dir="auto">{story.question.said}</q></p>
          </div>
        </section>
      )}
      {problem && <p className="form-problem" role="alert">{problem}</p>}
      {mine && (
        <div className="day-end">
          {mine.can_retry && <button type="button" className="btn small primary" disabled={busy} onClick={() => void run(() => api.retryDayStory(story.id))}>Retry</button>}
          <button type="button" className="btn small" disabled={busy} onClick={() => setAsking('hears')}>Change who can hear it</button>
          <button type="button" className="btn small" disabled={busy} onClick={() => setAsking('delete')}><Trash2 size={16} aria-hidden="true" /> Delete</button>
        </div>
      )}
      {asking === 'hears' && mine && (
        <ChangeHears now={{ everyone: story.heard_by === 'everyone', listeners: mine.listeners }} room={room} onClose={() => setAsking(null)}
          onSave={(hears) => { setAsking(null); void run(() => api.changeHears(story.id, hears)); }} />
      )}
      {asking === 'delete' && (
        <Modal label="Delete this story?" className="narrow" onClose={() => setAsking(null)}>
          <h2>Delete this story?</h2>
          <p>This recording is deleted for everyone. Your other stories stay. This cannot be undone.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setAsking(null)}>Keep it</button>
            <button type="button" className="btn danger" onClick={() => { setAsking(null); void run(() => api.deleteDayStory(story.id)); }}>Delete</button>
          </div>
        </Modal>
      )}
    </article>
  );
}

function ChangeHears({ now, room, onSave, onClose }: { now: Hears; room: Conversation; onSave(hears: Hears): void; onClose(): void }) {
  const [hears, setHears] = useState(now);
  const loses = !hears.everyone && (now.everyone || now.listeners.some((id) => !hears.listeners.includes(id)));
  return (
    <Modal label="Change who can hear this" className="narrow" onClose={onClose}>
      <WhoCanHear people={room.members.filter((m) => m.id !== room.me)} value={hears} onChange={setHears} />
      {loses && <p>Anyone you leave out loses it at once. They may already have heard it.</p>}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn primary" disabled={!isClear(hears)} onClick={() => onSave(hears)}>Save</button>
      </div>
    </Modal>
  );
}
