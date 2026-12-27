import { useState, type FormEvent } from 'react';
import { messageOf, type ConversationType } from '../api';

export const SHORTEST_PASSWORD = 8;

export const PasswordField = ({ fresh, value, onChange, label }: { fresh: boolean; value: string; onChange(value: string): void; label?: string }) => (
  <label className="field">{label ?? (fresh ? 'Choose a password' : 'Your password')}
    <input type="password" value={value} onChange={(e) => onChange(e.target.value)} required minLength={fresh ? SHORTEST_PASSWORD : undefined} maxLength={200}
      autoComplete={fresh ? 'new-password' : 'current-password'} />
    {fresh && <span className="form-hint">At least {SHORTEST_PASSWORD} characters. You need it each time you log in, so remember it.</span>}
  </label>
);

/** How long a login lasts, as in server/login.py. */
export const STAYS = (type: ConversationType) => (type === 'work' ? 'You are logged out 12 hours after you last used a work board.' : 'You stay logged in on this device, so you will rarely be asked.');

/** Someone who can log in here. new: they choose their first password. link: it was reset, so only their new link lets them choose one. */
export interface Who { id: string; name: string; state: 'new' | 'password' | 'link' }

/** The login. More than one person means that they share this device. */
export function LoginForm({ title, type, people, onLogin }: { title: string; type: ConversationType; people: Who[]; onLogin(password: string, id: string): Promise<unknown> }) {
  const [id, setId] = useState(people[0]!.id);
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const who = people.find((p) => p.id === id) ?? people[0]!, fresh = who.state === 'new', reset = who.state === 'link';
  const pick = (next: string) => { setId(next); setPassword(''); setProblem(''); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    try { await onLogin(password, who.id); } catch (error) { setProblem(messageOf(error)); setPassword(''); setBusy(false); }
  };
  return (
    <main className="form-page">
      <form className="form-narrow" onSubmit={submit}>
        <h2>{title}</h2>
        {people.length > 1 && (
          <fieldset className="who-logs-in">
            <legend>Who are you?</legend>
            {people.map((p) => <button key={p.id} type="button" className="btn small" aria-pressed={p.id === who.id} onClick={() => pick(p.id)}>{p.name}</button>)}
          </fieldset>
        )}
        {reset ? <p>Hello {who.name}. Your password was reset. Open the new private link you were sent, and choose a new password there.</p> : (
          <>
            <p>Hello {who.name}. {fresh ? `${type === 'work' ? 'This board holds private feedback, so choose' : 'Choose'} your own password. Then nobody else can open this as you, even with your link.` : 'Give your password to go on.'}</p>
            <div className="form-fields"><PasswordField fresh={fresh} value={password} onChange={setPassword} /></div>
            <p className="form-hint">{STAYS(type)}</p>
            {!window.isSecureContext && <p className="form-hint">This address is not encrypted. Do not use a password that you use somewhere else.</p>}
            {problem && <p className="form-problem" role="alert">{problem}</p>}
            <button type="submit" className="btn primary" disabled={!password || busy}>{fresh ? 'Save and open' : 'Log in'}</button>
            {!fresh && <p className="form-hint">Forgot it? Ask the person who sent you the link to reset it and send you a new one.</p>}
          </>
        )}
      </form>
    </main>
  );
}
