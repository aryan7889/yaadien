import { useCallback, useEffect, useRef, useState } from 'react';
import { api, messageOf, type Conversation, type Postcard, type SharedCard } from '../api';

interface Cards { cards: Postcard[]; shared: SharedCard | null }
/** What the postcards page and the page of missed points both show. It is kept while the app is open, so going from one to the other does not
 *  load again and comes back to the same postcard. */
interface Place extends Partial<Cards> { chosen: string; early: boolean }
const places = new Map<string, Place>();
const placeOf = (room: string) => places.get(room) ?? places.set(room, { chosen: '', early: false }).get(room)!;

export function useCards(room: Conversation) {
  const place = placeOf(room.id);
  const [found, setFound] = useState<Cards | undefined>(place.cards && { cards: place.cards, shared: place.shared ?? null });
  const [chosen, setChosen] = useState(place.chosen);
  const [early, setEarly] = useState(place.early);
  const [problem, setProblem] = useState('');
  const latest = useRef(JSON.stringify(found));
  const load = useCallback(() => Promise.all([api.postcards(room.id), api.shared(room.id)]).then(([cards, shared]) => {
    const next = { cards, shared }, text = JSON.stringify(next);
    if (text !== latest.current) { latest.current = text; Object.assign(placeOf(room.id), next); setFound(next); } // an unchanged card is not drawn again while it plays
    setProblem('');
  }, (e: unknown) => setProblem(messageOf(e))), [room.id]);
  // The room itself is refreshed every few seconds, so new cards and designs appear by themselves.
  useEffect(() => { void load(); }, [room, load]);
  const mine = found?.cards.find((c) => c.member_id === room.me);
  return {
    found, mine, chosen, problem, setProblem, load, waits: !!found?.cards.length && !!room.me && !mine && !early,
    choose: (id: string) => { placeOf(room.id).chosen = id; setChosen(id); },
    openEarly: () => { placeOf(room.id).early = true; setEarly(true); },
  };
}

/** Shown to someone who has not told their story yet. */
export function TellFirst({ count, onOpen }: { count: number; onOpen(): void }) {
  return (
    <>
      <p>{count === 1 ? 'One postcard is' : `${count} postcards are`} ready. Tell your story first if you can: hearing the others changes what you remember.</p>
      <button type="button" className="btn small" onClick={onOpen}>Open them now</button>
    </>
  );
}
