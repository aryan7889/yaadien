import { ArrowLeft } from 'lucide-react';
import type { Conversation } from '../api';
import { MissedBoard } from '../board/MissedBoard';
import { Link, postcardsPath } from '../router';
import { ReadIn, useReading } from './Reading';
import { TellFirst, useCards } from './useCards';

/** The page of what one person missed. Without a name in the address it is about the person who is looking. */
export function Missed({ room, of }: { room: Conversation; of?: string }) {
  const { found, waits, openEarly, problem } = useCards(room);
  const reading = useReading(room);
  const member = room.members.find((m) => m.id === (of || room.me));
  const ready = found?.cards.some((c) => c.member_id === member?.id);
  const shown = !!found && !waits && !!member && !!ready && found.cards.length > 1;
  return (
    <section className="cards">
      <div className="steps">
        <Link className="btn small" href={postcardsPath(room.id)}><ArrowLeft size={16} aria-hidden="true" /> Back to the postcards</Link>
        {shown && <ReadIn reading={reading} />}
      </div>
      {!found ? problem && <p role="alert">{problem}</p>
        : waits ? <><h2>What was missed</h2><TellFirst count={found.cards.length} onOpen={openEarly} /></>
          : !member || !ready ? <><h2>Nothing to compare yet</h2><p>{!member || member.id !== room.me ? 'This person has' : 'You have'} no postcard yet. The missed points come from comparing finished stories.</p></>
            : found.cards.length < 2 ? <><h2>Nothing to compare yet</h2><p>Waiting for one more story.</p></>
              : <MissedBoard key={member.id} room={room} member={member} cards={found.cards} say={reading.say} />}
    </section>
  );
}
