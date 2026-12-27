import type { Conversation } from '../api';
import { LogOut } from '../components/LogOut';
import { ParticipantCard } from '../components/ParticipantCard';
import { BOARDS } from '../router';
import { CardInbox } from './CardInbox';
import { ListLink, Page } from './Page';
import { asParticipant, memberStatus } from './people';

const silent = () => 0;

/** A work board for everyone except its manager: only the manager records here. */
export function WorkRoom({ room }: { room: Conversation }) {
  const me = room.members.find((m) => m.id === room.me)!;
  return (
    <Page title={room.title} action={<><LogOut to={BOARDS} /><ListLink /></>}>
      <main className="work-room">
        <h2>Your feedback</h2>
        <p>You are here as {me.person.name}. Only you can open the cards that are for you.</p>
        <CardInbox boardId={room.id} empty="There is nothing for you yet. New feedback appears here by itself." />
        <section aria-labelledby="people-title">
          <h3 id="people-title">People</h3>
          <ul className="people-list" data-many={room.members.length > 5}>
            {room.members.map((m) => <ParticipantCard key={m.id} person={asParticipant(m)} speaking={false} sessionLive={false} getLevel={silent} status={memberStatus(m, room.type)} />)}
          </ul>
        </section>
      </main>
    </Page>
  );
}
