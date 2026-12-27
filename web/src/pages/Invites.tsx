import { Check, Copy, Link2, MessageCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { api, messageOf, type Conversation, type Member } from '../api';
import { Modal } from '../components/Modal';
import { Portrait } from '../components/Portrait';
import { face, linkFor, rememberLink } from './people';

/** The host's list of private links, one per person. */
export function Invites({ conversation }: { conversation: Conversation }) {
  return (
    <section className="invites" aria-labelledby="invites-title">
      <div className="deck-head"><h2 id="invites-title">Private links</h2></div>
      <p className="hint">Send each person their own link. They choose their own password when they first open it. After that the link alone opens nothing.</p>
      <ul>{conversation.members.map((m) => <Invite key={m.id} member={m} mine={m.id === conversation.me} title={conversation.title} />)}</ul>
    </section>
  );
}

function Invite({ member, mine, title }: { member: Member; mine: boolean; title: string }) {
  const [link, setLink] = useState(() => linkFor(member.id));
  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const { name } = member.person;

  const make = async (forget = false) => {
    setProblem('');
    try { const made = await api.newLink(member.id, forget); rememberLink(made); setLink(made); } catch (e) { setProblem(messageOf(e)); }
  };
  const copy = async () => {
    // Browsers allow the clipboard only on secure pages. Elsewhere the older way still works.
    box.current!.select();
    const done = await (navigator.clipboard?.writeText(link!.url).then(() => true, () => false) ?? document.execCommand('copy'));
    setProblem(done ? '' : 'Copying is blocked here. The link is selected, so you can copy it yourself.');
    setCopied(done);
    if (done) setTimeout(() => setCopied(false), 2000);
  };

  return (
    <li>
      <span className="picker-face"><Portrait person={face(member.person)} /></span>
      <div className="invite-main">
        <strong>{mine ? `${name} (you)` : name}</strong>
        {link
          ? <input ref={box} readOnly value={link.url} aria-label={`Link for ${name}`} onFocus={(e) => e.target.select()} />
          : <span>{mine ? 'To use another phone or computer as you' : member.joined ? 'Already joined' : 'A new link replaces the one sent before'}</span>}
        {problem && <span role="alert">{problem}</span>}
      </div>
      {link ? (
        <div className="invite-actions">
          {!mine && (
            <a className="btn small" target="_blank" rel="noreferrer" aria-label={`Send to ${name} on WhatsApp`}
              href={`https://wa.me/?text=${encodeURIComponent(`${name}, this is your private link to “${title}” on Do Yaadein. Please don’t forward it.\n${link.url}`)}`}>
              <MessageCircle size={16} aria-hidden="true" /> WhatsApp
            </a>
          )}
          <button type="button" className="btn small" aria-label={`Copy the link for ${name}`} onClick={() => void copy()}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      ) : (
        <div className="invite-actions">
          {!mine && member.joined && <button type="button" className="btn small" aria-label={`Reset the password of ${name}`} onClick={() => setAsking(true)}>Reset password</button>}
          <button type="button" className="btn small" aria-label={`New link for ${name}`} onClick={() => void make()}><Link2 size={16} aria-hidden="true" /> New link</button>
        </div>
      )}
      {asking && (
        <Modal label={`Reset the password of ${name}?`} className="narrow" onClose={() => setAsking(false)}>
          <h2>Reset the password of {name}?</h2>
          <p>{name} is logged out everywhere, and their older links stop working, also for your other conversations and boards. You get a new link to send, and {name} chooses a new password with it.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setAsking(false)}>Keep it</button>
            <button type="button" className="btn primary" onClick={() => { setAsking(false); void make(true); }}>Reset and make a link</button>
          </div>
        </Modal>
      )}
    </li>
  );
}
