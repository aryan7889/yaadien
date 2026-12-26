import { useMemo, useState } from 'react';
import type { Conversation, Photo, Postcard } from '../api';
import { Modal } from '../components/Modal';
import { Portrait } from '../components/Portrait';
import { asParticipant } from '../pages/people';
import { albumPages, type AlbumPage } from './albumPages.ts';
import { seedOf } from './pages.ts';
import { BookFrame } from './Scrapbook';
import { dateOf, Doodle, Note, paperOf, Polaroid, tilt } from './Spread';

type Page = { kind: 'cover'; title: string } | ({ kind: 'album'; title: string } & AlbumPage<Photo>);

/** The photo album of one conversation: everyone's photos, next to their own words. The AI has no part in it. */
export function Album({ room, cards }: { room: Conversation; cards: Postcard[] }) {
  const [looking, setLooking] = useState<Photo | null>(null);
  const who = useMemo(() => new Map(room.members.map((m) => [m.id, m])), [room]);
  const cardOf = useMemo(() => new Map(cards.map((c) => [c.member_id, c])), [cards]);
  const chapters = useMemo(() => room.members.map((m) => ({
    member_id: m.id, photos: room.photos.filter((p) => p.added_by === m.id), points: cardOf.get(m.id)?.points ?? [],
  })), [room, cardOf]);
  const nameOf = (id: string) => who.get(id)?.person.name ?? '';
  const seed = seedOf(room.id), { photos } = room;
  const givers = room.members.filter((m) => photos.some((p) => p.added_by === m.id));

  if (!photos.length) return <p className="album-empty">The album opens with the first photo. Add photos on the memory wall below, and they come together here with everyone’s words.</p>;

  const pages = (wide: boolean): Page[] => [{ kind: 'cover', title: 'Cover' },
    ...albumPages(chapters, room.members.map((m) => m.person.name), wide).map((p) => ({ kind: 'album' as const, title: nameOf(p.member_id), ...p }))];

  const pictures = (list: Photo[], n: number, mini: boolean) => (
    <div className="sb-keep" data-count={list.length} data-lie={list.every((p) => p.width > p.height)}>
      {list.map((p, i) => mini ? <Polaroid key={p.id} photo={p} n={n + i * 3 + 1} />
        : <button key={p.id} type="button" className="sb-open" aria-label={`Look closely: ${p.caption || `a photo from ${nameOf(p.added_by)}`}`} onClick={() => setLooking(p)}><Polaroid photo={p} n={n + i * 3 + 1} /></button>)}
    </div>
  );
  const draw = (page: Page, index: number, _: boolean, mini: boolean) => {
    const n = seed % 97 + index * 7, paper = paperOf(seed, index);
    if (page.kind === 'cover') {
      return (
        <div className="sb-spread" data-paper={paper} data-kind="cover">
          <div className="sb-half" data-side="left">
            <div className="sb-cover">
              <span className="sb-label">Photo album</span>
              <h3 dir="auto">{room.title}</h3>
              <p className="sb-by"><span>{photos.length === 1 ? 'One photo' : `${photos.length} photos`}, next to your family’s own words</span></p>
              <p className="sb-date">{dateOf(room.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          </div>
          <div className="sb-half" data-side="right">
            <div className="sb-cover-picture"><div className="sb-keep" data-count="1"><Polaroid photo={photos[0]!} n={4} /></div></div>
            <div className="sb-people"><span>Photos from</span><ul>{givers.slice(0, 7).map((m) => <li key={m.id}><span className="sb-face"><Portrait person={asParticipant(m)} /></span>{m.person.name}</li>)}{givers.length > 7 && <li>and {givers.length - 7} more</li>}</ul></div>
          </div>
        </div>
      );
    }
    const member = who.get(page.member_id)!, sorted = cardOf.get(member.id)?.scrapbook;
    return (
      <div className="sb-spread" data-paper={paper} data-kind="album">
        <div className="sb-half" data-side="left">
          <header><span className="sb-number">{String(index + 1).padStart(2, '0')}</span><h3>From {member.person.name}</h3></header>
          <Doodle n={n} />
          <div className="sb-board">
            {page.photos.length ? pictures(page.photos, n, mini)
              : <div className="sb-keep"><figure className="sb-photo sb-person" style={tilt(n, 3)}><Portrait person={asParticipant(member)} /><figcaption>{member.person.name}</figcaption><i className="sb-tape" data-tape={n % 4} /></figure></div>}
          </div>
        </div>
        <div className="sb-half" data-side="right">
          <header><span className="sb-month">{dateOf(room.created_at, { month: 'long', year: 'numeric' })}</span></header>
          <Doodle n={n + 2} />
          <div className="sb-board" data-notes={page.points.length} data-keep="false">
            {page.points.length > 0 ? <ul className="sb-notes">{page.points.map((p, i) => <Note key={p.ref} point={p} n={n + 3 + i} book={{ member }} mini={mini} drawing={sorted?.[p.ref]?.drawings[0]} />)}</ul>
              : page.more.length > 0 && pictures(page.more, n + 3, mini)}
          </div>
        </div>
      </div>
    );
  };
  return (
    <>
      <BookFrame title={room.title} name="Album" face={null} pages={pages} draw={draw} />
      {looking && (
        <Modal label={looking.caption || `A photo from ${nameOf(looking.added_by)}`} className="preview" onClose={() => setLooking(null)}>
          <div className="preview-layout">
            <figure><img src={looking.url} alt={looking.caption || 'A family photo'} /></figure>
            <div className="preview-info wall-info">
              <div className="preview-title">{looking.caption && <h2 dir="auto">{looking.caption}</h2>}<p>From {nameOf(looking.added_by)}</p></div>
              <span />
              <div className="modal-actions"><button type="button" className="btn primary" data-autofocus onClick={() => setLooking(null)}>Close</button></div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
