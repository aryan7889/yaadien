import type { CSSProperties, ReactNode } from 'react';

/** A sticker: the drawing on a white die-cut edge. */
export function Sticker({ x, y, w, box, turn = 0, name, children }: { x: number; y: number; w: number; box: [number, number]; turn?: number; name: string; children: ReactNode }) {
  const h = (w * box[1]) / box[0];
  return (
    <div className={`sc-sticker ${name}`} data-moves="" style={{ left: x - w / 2, top: y - h / 2, width: w, height: h, '--turn': `${turn}deg` } as CSSProperties}>
      <svg viewBox={`-8 -8 ${box[0] + 16} ${box[1] + 16}`}><g className="sc-cut" aria-hidden="true">{children}</g><g>{children}</g></svg>
    </div>
  );
}
export const Mic = () => <>
  <path d="M50 118v34M28 156h44" fill="none" stroke="var(--sc-stand)" strokeWidth="9" strokeLinecap="round" />
  <path d="M14 62v14c0 48 72 48 72 0V62" fill="none" stroke="var(--sc-arm)" strokeWidth="9" strokeLinecap="round" />
  <rect x="26" y="4" width="48" height="94" rx="24" fill="var(--sc-body)" /><path d="M26 28a24 24 0 0 1 48 0v26H26Z" fill="var(--sc-grille)" />
  <path d="M32 22h36M28 33h44M27 44h46M38 9v44M50 5v48M62 9v44" stroke="var(--sc-mesh)" strokeWidth="2.4" fill="none" /><rect x="25" y="53" width="50" height="8" fill="var(--sc-stand)" />
  <circle className="sc-lamp" cx="50" cy="78" r="6" fill="var(--sc-lamp)" />
</>;
export const Chai = () => <>
  <path d="M10 34h72l-8 82a8 8 0 0 1-8 7H26a8 8 0 0 1-8-7Z" fill="var(--sc-glass)" /><path d="M14 52h64l-6 62a6 6 0 0 1-6 5H26a6 6 0 0 1-6-5Z" fill="var(--sc-tea)" /><path d="M14 52h64l-1 9H15Z" fill="var(--sc-froth)" />
  <path d="M28 40l5 76M46 40v76M64 40l-5 76" stroke="var(--sc-gleam)" strokeWidth="3" /><path className="sc-steam" d="M34 24c-8-9 8-12 0-22M56 24c-8-9 8-12 0-22" fill="none" stroke="var(--sc-steam)" strokeWidth="5" strokeLinecap="round" />
</>;

export function Peg({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return <svg className="sc-peg" viewBox="0 0 18 54" style={{ left: x - 9, top: y - 24, rotate: `${turn}deg` }}><path d="M2 2h14l-1 50H3Z" fill="var(--sc-peg)" /><path d="M9 2h7l-1 50H9Z" fill="var(--sc-peg-deep)" /><path d="M1 20h16" stroke="var(--sc-spring)" strokeWidth="4" /></svg>;
}
/** A picture on the rope. Without one it is an empty frame, waiting for a photo. */
export function Hanging({ x, y, w, turn, n, src, children }: { x: number; y: number; w: number; turn: number; n: number; src: string | null; children?: ReactNode }) {
  return <div className="sc-hang" style={{ left: x - w / 2, top: y, width: w, '--turn': `${turn}deg`, animationDelay: `${n * -1.7}s` } as CSSProperties}><figure>{src ? <img src={src} alt="" /> : <span>your photo</span>}<i /></figure>{children}</div>;
}
