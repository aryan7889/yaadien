import { Check, Lock, Users } from 'lucide-react';
import type { Hears, Member } from '../api';
import { asParticipant } from '../pages/people';
import { Portrait } from './Portrait';

/** Private is chosen at the start, and nobody is: a story is never opened by mistake. */
export const NOBODY_YET: Hears = { everyone: false, listeners: [] };
export const isClear = (h: Hears) => h.everyone || h.listeners.length > 0;
const names = new Intl.ListFormat('en', { type: 'conjunction' });
export const namesOf = (ids: string[], people: Member[]) => names.format(people.filter((m) => ids.includes(m.id)).map((m) => m.person.name));

/** The choice for one story of Our Day. people: everyone here except the speaker. */
export function WhoCanHear({ people, value, onChange }: { people: Member[]; value: Hears; onChange(value: Hears): void }) {
  const { everyone, listeners } = value;
  const toggle = (id: string) => onChange({ everyone: false, listeners: listeners.includes(id) ? listeners.filter((x) => x !== id) : [...listeners, id] });
  return (
    <fieldset className="hears">
      <legend>Who can hear this?</legend>
      <button type="button" className="hears-way" aria-pressed={!everyone} onClick={() => { if (everyone) onChange(NOBODY_YET); }}>
        <strong><Lock size={18} aria-hidden="true" /> Only the people I choose</strong><span>Nobody else can hear it or see that it exists.</span>
      </button>
      {!everyone && (
        <ul className="picker" aria-label="People who can hear this">
          {people.map((m) => (
            <li key={m.id}>
              <button type="button" aria-pressed={listeners.includes(m.id)} onClick={() => toggle(m.id)}>
                <span className="picker-face"><Portrait person={asParticipant(m)} /></span>
                <span className="picker-text"><strong>{m.person.name}</strong></span>
                <span className="picker-mark"><Check size={14} aria-hidden="true" /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="hears-way" aria-pressed={everyone} onClick={() => onChange({ everyone: true, listeners: [] })}>
        <strong><Users size={18} aria-hidden="true" /> Everyone in this family</strong><span>Also people who join later.</span>
      </button>
    </fieldset>
  );
}
