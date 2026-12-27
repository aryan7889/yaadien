import { Lock, Trash2, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, messageOf, type Conversation, type DayStory, type Hears } from '../api';
import { Modal } from '../components/Modal';
import { Portrait } from '../components/Portrait';
import { VoiceButton } from '../components/VoiceButton';
import { isClear, namesOf, WhoCanHear } from '../components/WhoCanHear';
import { asParticipant } from './people';

const when = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Our Day: my own stories and the ones I may hear, newest first. The server never mentions any other story. */
export function DayStories({ room }: { room: Conversation }) {
  const [stories, setStories] = useState<DayStory[]>();
  const [problem, setProblem] = useState('');
  const load = () => api.dayStories(room.id).then((s) => { setStories(s); setProblem(''); }, (e: unknown) => setProblem(messageOf(e)));
  // The room refreshes every few seconds, and the stories with it.
  useEffect(() => { void load(); }, [room]);

  // A story I just saved comes into view.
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
      <h2 id="stories-title" ref={heading}>Stories</h2>
      <p>Your own stories, and the ones others let you hear.</p>
      {problem && <p className="form-problem" role="alert">{problem}</p>}
      {stories?.length === 0 && <p>None yet. Record the first one above.</p>}
      {stories?.map((s) => <Story key={s.id} story={s} room={room} onChanged={load} />)}
    </section>
  );
}

function Story({ story, room, onChanged }: { story: DayStory; room: Conversation; onChanged(): Promise<unknown> }) {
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
    <article className="day-story" aria-label={`${mine ? 'Your' : `${name}’s`} story, ${when(story.created_at)}`}>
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
