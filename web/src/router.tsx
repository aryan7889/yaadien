import { addressOf, screenOf } from './engine/links';
import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

/** The app has few screens, so this is the whole router. main.tsx says which screen belongs to which path. */
/** The front screen: always the landing page, for everyone. */
export const HOME = '/';
export const CONVERSATIONS = '/conversations';
export const BOARDS = '/boards';
export const NEW = '/new';
export const NEW_BOARD = '/new/board';
/** For an owner: who can start conversations. An invitation is /start#<code>. */
export const STARTERS = '/starters';
/** A finished conversation that anyone may look at, without a login. */
export const EXAMPLE = '/example';
/** The scroll story: what the app is, told as one made-up memory. */
export const TALE = '/story';
export const roomPath = (id: string) => `/c/${id}`;
/** Everyone's postcards of one memory conversation, and from there what one person missed. */
export const postcardsPath = (id: string) => `/c/${id}/postcards`;
export const missedPath = (id: string, member = '') => `/c/${id}/missed${member && `/${member}`}`;
/** Our Day: the card of one day, like 2026-12-27. */
export const dayPath = (id: string, day: string) => `/c/${id}/day/${day}`;
/** One private card. It opens only for the people the server allows. */
export const cardPath = (id: string) => `/card/${id}`;
/** The studio with its demo script. Nothing links to it. */
export const CONVERSATION = '/conversation';

/** Returns false to stay. Set by a screen that would lose something. */
type Guard = (to: string) => boolean;
let guard: Guard | null = null;
const here = () => screenOf(location.pathname, location.hash);
let current = here();
// An older link has its secret in the address. Move it, so opening the page again sends it to nobody.
if (addressOf(current) !== current && !location.hash) history.replaceState(null, '', addressOf(current));
const listeners = new Set<() => void>();
const changed = () => { current = here(); listeners.forEach((l) => l()); };

window.addEventListener('popstate', () => {
  if (here() !== current && guard && !guard(here())) { history.pushState(null, '', addressOf(current)); return; }
  changed();
});

export function setLeaveGuard(next: Guard | null) { guard = next; }

/** `replace` leaves no way back, for addresses that should not stay in the history. */
export function navigate(to: string, replace = false) {
  if (to === current || (guard && !guard(to))) return;
  if (replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  changed();
  scrollTo(0, 0);
}

export const usePath = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);

/** A real link, so it can be opened in a new tab, that changes screen without a reload. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={go} {...rest} />;
}
