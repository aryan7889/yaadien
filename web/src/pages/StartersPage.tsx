import { Copy, MessageCircle, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, messageOf, type Starters } from '../api';
import { Modal } from '../components/Modal';
import { ListLink, Message, Page } from './Page';

const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** For an owner of the app: who can start conversations, and invitations for more people. */
export function StartersPage() {
  const [data, setData] = useState<Starters>();
  const [problem, setProblem] = useState<unknown>(null);
  const [name, setName] = useState('');
  const [made, setMade] = useState<{ name: string; url: string }>();
  const [copied, setCopied] = useState(false);
  const [showing, setShowing] = useState<Starters['choices'][number]>();
  const [stopping, setStopping] = useState<Starters['people'][number]>();
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const load = useCallback(() => api.starters().then((s) => { setData(s); setProblem(null); }, setProblem), []);
  useEffect(() => { void load(); }, [load]);

  if (!data) {
    if (problem instanceof ApiError && problem.status === 404) return <Message title="This page is for the owner"><p>Only the owner of this app can invite people to start conversations. If that is you, log in first.</p><ListLink /></Message>;
    return problem ? <Message title="This page could not be loaded"><p>{messageOf(problem)}</p></Message> : <Page action={<ListLink />}><main /></Page>;
  }
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try { await work(); await load(); } catch (e) { setProblem(e); }
    setBusy(false);
  };
  const invite = (e: FormEvent) => {
    e.preventDefault();
    const who = name.trim();
    void run(async () => { setMade({ name: who, ...await api.inviteStarter(who) }); setName(''); setCopied(false); });
  };
  const copy = async () => {
    box.current!.select(); // so it can be copied by hand where the clipboard is blocked
    setCopied(await (navigator.clipboard?.writeText(made!.url).then(() => true, () => false) ?? document.execCommand('copy')));
  };

  return (
    <Page action={<ListLink />}>
      <main className="form-page">
        <div className="form-panel starters">
          <h2>Who can start conversations</h2>
          <p>{data.anyone
            ? `Right now anyone who opens this app can start a conversation or board. Visitors made ${data.today.recordings} of the ${data.today.of} recordings they can make together today. You and the people you invite have no limit.`
            : 'Everyone with a private link can join and record. Only the people here can start a new conversation or board, because each one uses your Sarvam credits.'}</p>
          <ul>
            {data.people.map((p) => (
              <li key={p.id}>
                <span><strong>{p.name}</strong><span>{p.owner ? 'Owner' : `Since ${day(p.since)}`}, {p.conversations === 1 ? '1 conversation' : `${p.conversations} conversations`}</span></span>
                {!p.owner && <button type="button" className="btn small" disabled={busy} aria-label={`Stop ${p.name}`} onClick={() => setStopping(p)}>Stop</button>}
              </li>
            ))}
            {data.links.map((l) => (
              <li key={l.id}>
                <span><strong>{l.name}</strong><span>Invited, not used yet</span></span>
                <button type="button" className="btn small" disabled={busy} aria-label={`Cancel the invitation for ${l.name}`} onClick={() => void run(async () => { await api.cancelInvitation(l.id); setMade(undefined); })}>Cancel</button>
              </li>
            ))}
          </ul>
          <form onSubmit={invite}>
            <label className="field">Invite someone<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="Their name" autoComplete="off" /></label>
            <button type="submit" className="btn primary" disabled={!name.trim() || busy}><UserPlus size={18} aria-hidden="true" /> Make an invitation</button>
          </form>
          {made && (
            <div className="starters-made" role="status">
              <label className="field">Send this to {made.name}<input ref={box} readOnly value={made.url} onFocus={(e) => e.target.select()} /></label>
              <p className="form-hint">It works once, for 7 days. You see it only now.</p>
              <div>
                <a className="btn small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${made.name}, with this link you can start your own conversations on Do Yaadein. It works once, so please don’t forward it.\n${made.url}`)}`}><MessageCircle size={16} aria-hidden="true" /> WhatsApp</a>
                <button type="button" className="btn small" onClick={() => void copy()}><Copy size={16} aria-hidden="true" /> {copied ? 'Copied' : 'Copy'}</button>
              </div>
            </div>
          )}
          <section className="starters-example" aria-labelledby="example-title">
            <h3 id="example-title">The example for visitors</h3>
            <p>Anyone can open it from the front page and hear it, without a login and without using credits.</p>
            {data.choices.length ? (
              <ul>
                {data.choices.map((c) => (
                  <li key={c.id}>
                    <span><strong>{c.title}</strong><span>{c.id === data.example ? 'Everyone can see this now' : c.people.join(', ')}</span></span>
                    {c.id === data.example
                      ? <button type="button" className="btn small" disabled={busy} aria-label={`Stop showing ${c.title}`} onClick={() => void run(() => api.chooseExample(null))}>Stop showing</button>
                      : <button type="button" className="btn small" disabled={busy} aria-label={`Show ${c.title} to everyone`} onClick={() => setShowing(c)}>Show to everyone</button>}
                  </li>
                ))}
              </ul>
            ) : <p>You need a memory conversation of your own with at least two finished stories.</p>}
          </section>
          {problem !== null && <p className="form-problem" role="alert">{messageOf(problem)}</p>}
        </div>
      </main>
      {showing && (
        <Modal label={`Show ${showing.title} to everyone?`} className="narrow" onClose={() => setShowing(undefined)}>
          <h2>Show “{showing.title}” to everyone?</h2>
          <p>Anyone on the internet can then hear every recording in it, and see its names, faces, photos and postcards, also what is added later. Do this only if {showing.people.join(', ')} have all agreed.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setShowing(undefined)}>Keep it private</button>
            <button type="button" className="btn primary" onClick={() => { const { id } = showing; setShowing(undefined); void run(() => api.chooseExample(id)); }}>Show to everyone</button>
          </div>
        </Modal>
      )}
      {stopping && (
        <Modal label={`Stop ${stopping.name}?`} className="narrow" onClose={() => setStopping(undefined)}>
          <h2>Stop {stopping.name}?</h2>
          <p>{stopping.name} can’t start new conversations or add people any more. Everything they already have stays and still works.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setStopping(undefined)}>Keep</button>
            <button type="button" className="btn primary" onClick={() => { const { id } = stopping; setStopping(undefined); void run(() => api.stopStarter(id)); }}>Stop</button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
