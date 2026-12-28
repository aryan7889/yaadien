import { ArrowRight, Headphones, ImagePlus, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, messageOf, type Conversation, type ConversationType, type SavedPerson } from '../api';
import { LoginForm, type Who } from '../components/LoginForm';
import { LogOut } from '../components/LogOut';
import { MemoryWall } from '../components/MemoryWall';
import { Missed } from '../components/Missed';
import { Modal } from '../components/Modal';
import { ParticipantCard } from '../components/ParticipantCard';
import { Portrait } from '../components/Portrait';
import { Postcards } from '../components/Postcards';
import { StartLink } from '../components/StartLink';
import { BOARDS, Link, navigate, postcardsPath } from '../router';
import { BoardNotes } from './BoardNotes';
import { CardInbox } from './CardInbox';
import { DayCard, Days } from './DayStories';
import { Invites } from './Invites';
import { ListLink, Message, Page } from './Page';
import { PeoplePicker } from './PeoplePicker';
import { WorkRoom } from './WorkRoom';
import { StoryRoom } from './StoryRoom';
import { asParticipant, isBoard, memberStatus, rememberLink, typeLabel } from './people';

const REFRESH_MS = 3000;
const silent = () => 0;

/** The last memory conversation or Our Day, so that its pages follow each other without an empty moment. */
let last: Conversation | undefined;
/** which: the member whose missed points are shown, or the day. */
interface Props { id: string; view?: 'postcards' | 'missed' | 'day'; which?: string }

/** The conversation room, and the pages of its postcards, missed points and days. Who has joined appears by itself. */
export function RoomPage({ id, view, which }: Props) {
  const [room, setRoom] = useState(last?.id === id ? last : undefined);
  const [problem, setProblem] = useState<unknown>(null);
  const [adding, setAdding] = useState(false);
  const load = useCallback(() => api.conversation(id).then((c) => { if (c.type === 'memory' || c.type === 'day') last = c; setRoom(c); setProblem(null); }, setProblem), [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    const back = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, [load]);

  if (problem instanceof ApiError && problem.status === 404) {
    return <Message title="This conversation can’t be opened here"><p>Open the private link you were sent. If it does not work, ask for a new one.</p></Message>;
  }
  if (problem instanceof ApiError && problem.status === 401) {
    return <LogInAgain id={id} onDone={load} />;
  }
  if (!room) return problem ? <Message title="The conversation could not be loaded"><p>{messageOf(problem)}</p></Message> : <Page><main /></Page>;

  if (!room.me) return <Example room={room} view={view} which={which} onChanged={load} />;
  const me = room.members.find((m) => m.id === room.me)!;
  if (room.type === 'work' && !room.is_host) return <WorkRoom room={room} />;
  if (view === 'day' && which && room.type === 'day') {
    return <Page title={room.title} action={<ListLink />}><main className="cards-page"><DayCard key={me.id} room={room} day={which} /></main></Page>;
  }
  if (view && view !== 'day' && room.type === 'memory') {
    return (
      <Page title={room.title} action={<ListLink />}>
        <main className="cards-page">{view === 'missed' ? <Missed room={room} of={which} /> : <Postcards room={room} onChanged={load} />}</main>
      </Page>
    );
  }
  const board = isBoard(room.type), day = room.type === 'day', sharesPhotos = !day && room.type !== 'work';
  const goTo = (heading: string) => document.getElementById(heading)?.scrollIntoView({ behavior: 'smooth' });
  const joined = room.members.filter((m) => m.joined).length;
  const deck = (
    <>
      <section className="people" aria-labelledby="people-title">
        <div className="deck-head">
          <h2 id="people-title">People <span className="count" aria-live="polite">{joined} of {room.members.length} joined</span></h2>
          {/* These come far below, so there is a short way to them. */}
          {board && sharesPhotos && <button type="button" className="btn small" onClick={() => goTo('wall-title')}><ImagePlus size={16} aria-hidden="true" /> Photos</button>}
          {day && <button type="button" className="btn small" onClick={() => goTo('stories-title')}><Headphones size={16} aria-hidden="true" /> Days</button>}
          {room.is_host && <button type="button" className="btn small" onClick={() => setAdding(true)}><UserPlus size={16} aria-hidden="true" /> Add person</button>}
        </div>
        <ul className="people-list" data-many={room.members.length > 5}>
          {room.members.map((m) => (
            <ParticipantCard key={m.id} person={asParticipant(m)} speaking={false} sessionLive={false} getLevel={silent} status={memberStatus(m, room.type)} />
          ))}
        </ul>
      </section>
      {room.is_host && <Invites conversation={room} />}
    </>
  );
  return (
    <div className="room" data-type={room.type}>
      <div className="studio">
        <Page night={false} title={room.title} action={<><span className="room-type">{typeLabel(room.type)}</span>{room.type === 'work' && <LogOut to={BOARDS} />}<ListLink /></>}>
          <main>
            <StoryRoom key={me.id} room={room} me={me} onChanged={load}>{deck}</StoryRoom>
            {room.type === 'memory' ? (
              <>
                <ToPostcards room={room} />
                <MemoryWall room={room} onChanged={load} />
              </>
            ) : day ? <Days key={me.id} room={room} /> : (
              <>
                {room.type !== 'work' && <CardInbox key={`cards-${me.id}`} boardId={room.id} heading="For you" />}
                <BoardNotes key={me.id} room={room} onAddPerson={() => setAdding(true)} />
                {sharesPhotos && <MemoryWall room={room} onChanged={load} />}
              </>
            )}
          </main>
        </Page>
      </div>
      {adding && <AddToRoom room={room} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); void load(); }} />}
    </div>
  );
}

/** What someone sees who only looks at the example: the same pages, without a room. */
function Example({ room, view, which, onChanged }: { room: Conversation; view?: string; which?: string; onChanged(): Promise<unknown> }) {
  useEffect(() => { if (view !== 'postcards' && view !== 'missed') navigate(postcardsPath(room.id), true); }, [view, room.id]);
  return (
    <Page title={room.title} action={<StartLink plain />}>
      <main className="cards-page">
        <p className="example-note">This is an example, and you can only look at it. Every voice is a real recording.</p>
        {view === 'missed' ? <Missed room={room} of={which} /> : <Postcards room={room} onChanged={onChanged} />}
      </main>
    </Page>
  );
}

/** For someone who opened this before and is not logged in now. */
function LogInAgain({ id, onDone }: { id: string; onDone(): Promise<unknown> }) {
  const [info, setInfo] = useState<{ title: string; type: ConversationType; people: Who[] }>();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    api.whoLogsIn(id).then((i) => setInfo({ ...i, people: i.people.map((p) => ({ id: p.member_id, name: p.name, state: p.state })) }), (e: unknown) => setProblem(messageOf(e)));
  }, [id]);
  if (!info) return problem ? <Message title="The login could not be loaded"><p>{problem}</p></Message> : <Page action={<ListLink />}><main /></Page>;
  return <Page action={<ListLink />}><LoginForm {...info} onLogin={(password, member) => api.login(id, password, member).then(onDone)} /></Page>;
}

/** The way from the room to the postcards page, as soon as one postcard is ready. */
function ToPostcards({ room }: { room: Conversation }) {
  const ready = room.members.filter((m) => m.status === 'ready'), told = ready.some((m) => m.id === room.me);
  if (!ready.length) return null;
  return (
    <section className="to-cards" aria-labelledby="to-cards-title">
      <div className="to-cards-faces" aria-hidden="true">{ready.slice(0, 5).map((m) => <span key={m.id}><Portrait person={asParticipant(m)} /></span>)}</div>
      <div className="to-cards-text">
        <h2 id="to-cards-title">Postcards</h2>
        <p>{ready.length === 1 ? 'One postcard is' : `${ready.length} postcards are`} ready.{!told && ' Tell your story first if you can: hearing the others changes what you remember.'}</p>
      </div>
      <Link className={told ? 'btn primary' : 'btn'} href={postcardsPath(room.id)}>See the postcards <ArrowRight size={18} aria-hidden="true" /></Link>
    </section>
  );
}

function AddToRoom({ room, onClose, onAdded }: { room: Conversation; onClose(): void; onAdded(): void }) {
  const [people, setPeople] = useState<SavedPerson[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const here = new Set(room.members.map((m) => m.person.id));
    api.people().then((all) => setPeople(all.filter((p) => !here.has(p.id))), (e: unknown) => setProblem(messageOf(e)));
    // The list is read once, when the window opens.
  }, []);
  const add = async () => {
    setBusy(true);
    try {
      for (const id of selected) rememberLink(await api.addMember(room.id, id));
      onAdded();
    } catch (e) { setProblem(messageOf(e)); setBusy(false); }
  };
  return (
    <Modal label="Add people" className="narrow" onClose={onClose}>
      <h2>Add people</h2>
      <PeoplePicker people={people} selectedIds={selected} onChange={setSelected}
        onSaved={(p) => { setPeople((all) => [...all, p]); setSelected((ids) => [...ids, p.id]); }} />
      {problem && <p className="form-problem" role="alert">{problem}</p>}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn primary" disabled={!selected.length || busy} onClick={() => void add()}>Add to conversation</button>
      </div>
    </Modal>
  );
}
