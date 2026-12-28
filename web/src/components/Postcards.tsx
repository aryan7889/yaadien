import { ArrowLeft, ArrowRight, Images, Sparkles, Users } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { api, messageOf, type Conversation, type Postcard } from '../api';
import { asParticipant } from '../pages/people';
import { HOME, Link, missedPath, roomPath } from '../router';
import { Album } from '../scrapbook/Album';
import { Scrapbook } from '../scrapbook/Scrapbook';
import { SharedScrapbook } from '../scrapbook/Shared';
import { Portrait } from './Portrait';
import { ReadIn, useReading } from './Reading';
import { StoryWords } from './StoryWords';
import { TellFirst, useCards } from './useCards';

const EVERYONE = 'everyone', ALBUM = 'album';

/** The postcards page: everyone's personal postcard, the shared one and the photo album. Mine opens first and the faces open the others. */
export function Postcards({ room, onChanged }: { room: Conversation; onChanged(): Promise<unknown> }) {
  const { found, mine, waits, openEarly, chosen, choose, problem, setProblem, load } = useCards(room);
  const reading = useReading(room);
  const back = <Link className="btn small" href={room.me ? roomPath(room.id) : HOME}><ArrowLeft size={16} aria-hidden="true" /> {room.me ? 'Back to the recording' : 'Back to the front page'}</Link>;
  if (!found?.cards.length || waits) {
    return (
      <section className="cards" aria-labelledby="cards-title">
        <div className="steps">{back}</div>
        <h2 id="cards-title">Postcards</h2>
        {waits ? <TellFirst count={found!.cards.length} onOpen={openEarly} /> : problem ? <p role="alert">{problem}</p> : found && <p>No postcard is ready yet. They appear here by themselves when a story is finished.</p>}
      </section>
    );
  }
  const { cards, shared } = found;
  const order = mine ? [mine, ...cards.filter((c) => c !== mine)] : cards;
  const card = order.find((c) => c.member_id === chosen) ?? order[0]!;
  const member = room.members.find((m) => m.id === card.member_id);
  if (!member) return null; // the room is a moment behind
  const together = shared && shared.moments.length > 0 ? shared : null, all = chosen === EVERYONE && !!together, album = chosen === ALBUM;
  const tabs = [order[0]!.member_id, ...(together ? [EVERYONE] : []), ALBUM, ...order.slice(1).map((c) => c.member_id)], open = album ? ALBUM : all ? EVERYONE : card.member_id, personal = !all && !album;
  const { say } = reading;
  // The card and its photos in the reader's language. Longer words get more room, because the pages are planned from these.
  const inWords = (c: Postcard) => ({ ...c, title: say(c.title), points: c.points.map((p) => ({ ...p, text: say(p.text) })) });
  const read = {
    room: { ...room, title: say(room.title), question: say(room.question), photos: room.photos.map((p) => ({ ...p, caption: say(p.caption) })) },
    card: inWords(card),
  };
  const own = card === mine, designing = card.design?.status === 'designing' || !card.design;
  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(open) + step + tabs.length) % tabs.length]!;
    choose(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  const remake = async () => {
    try { await api.remakeCard(card.design!.id); await load(); } catch (e) { setProblem(messageOf(e)); }
  };

  // On a shared page the question is about the person who is looking, if they have told their story.
  const whose = personal || !room.me ? member : mine && room.members.find((m) => m.id === mine.member_id);
  const next = (look: string) => cards.length > 1 && whose && (
    <Link className={look} href={missedPath(room.id, whose.id === room.me ? '' : whose.id)}>{whose.id === room.me ? 'Show me what I missed' : `Show me what ${whose.person.name} missed`} <ArrowRight size={18} aria-hidden="true" /></Link>
  );

  return (
    <section className="cards" aria-labelledby="cards-title">
      <div className="steps">{back}{next('btn small')}</div>
      <div className="cards-title"><h2 id="cards-title">Postcards</h2><ReadIn reading={reading} /></div>
      {cards.length === 1 && <p>Waiting for one more story.</p>}
      <div className="card-tabs" role="tablist" aria-label="Whose postcard" onKeyDown={move}>
        {tabs.map((id) => {
          const m = room.members.find((x) => x.id === id);
          return (m || id === EVERYONE || id === ALBUM) && (
            <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={id === open} aria-controls="card-panel" tabIndex={id === open ? 0 : -1} onClick={() => choose(id)}>
              <span className="card-tab-face">{m ? <Portrait person={asParticipant(m)} /> : id === ALBUM ? <Images size={22} aria-hidden="true" /> : <Users size={22} aria-hidden="true" />}</span>{!m ? (id === ALBUM ? 'Album' : 'Everyone') : id === mine?.member_id ? 'You' : m.person.name}
            </button>
          );
        })}
      </div>
      <div id="card-panel" role="tabpanel" aria-labelledby={`tab-${open}`}>
        {album ? <Album room={read.room} cards={cards.map(inWords)} /> : all ? <SharedScrapbook room={read.room} shared={together} cards={cards} say={say} /> : <Scrapbook key={card.recording_id} room={read.room} member={member} card={read.card} />}
        {personal && <div className="card-below" aria-live="polite">
          {designing && <p>{card.design?.openui ? 'Making a new design. This takes a moment.' : 'The design is being made. The points and voices already work.'}</p>}
          {own && !designing && (card.design!.remakes_left > 0
            ? <><button type="button" className="btn small" onClick={() => void remake()}><Sparkles size={16} aria-hidden="true" /> Make a new design</button><p>{card.design!.remakes_left} left. Your points and voice stay the same.</p></>
            : <p>You have used all your new designs.</p>)}
          {problem && <p role="alert">{problem}</p>}
        </div>}
      </div>
      <p className="step-on">{next('btn primary')}</p>
      {personal && own && <StoryWords key={card.recording_id} recordingId={card.recording_id} onChanged={onChanged} />}
    </section>
  );
}
