/** Which day a story of Our Day belongs to, and what Play all plays next. Days follow the clock of whoever is looking. */
interface Told { id: string; created_at: number }

const two = (n: number) => String(n).padStart(2, '0');
/** 2026-12-27. It is also the last part of the address of that day's card. */
export const dayOf = (seconds: number) => {
  const d = new Date(seconds * 1000);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** Newest day first. Within a day the stories come in the order they were told. */
export function byDay<T extends Told>(stories: T[]): { day: string; stories: T[] }[] {
  const days = new Map<string, T[]>();
  for (const s of [...stories].sort((a, b) => a.created_at - b.created_at)) days.set(dayOf(s.created_at), [...(days.get(dayOf(s.created_at)) ?? []), s]);
  return [...days].map(([day, all]) => ({ day, stories: all })).reverse();
}

/** Today, Yesterday, or the date in full. */
export function dayName(day: string, now = Date.now() / 1000) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const yesterday = new Date(now * 1000);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === dayOf(now)) return 'Today';
  if (day === dayOf(yesterday.getTime() / 1000)) return 'Yesterday';
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** The story after or before the one at this moment. When that one was taken away, its successor has moved into its place. */
export function neighbour<T extends Told>(queue: T[], current: { id: string; place: number }, step: 1 | -1): T | undefined {
  const here = queue.findIndex((s) => s.id === current.id);
  return here >= 0 ? queue[here + step] : queue[step === 1 ? current.place : current.place - 1];
}
