import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useMotion } from '../story/dotHelpers.ts';

const PLAY_MS = 4200;

/** Several pictures share one page, so each keeps its own names for its colour fills. */
const own = (svg: string, name: string) => svg
  .replace(/\bid="([^"]+)"/g, `id="${name}-$1"`)
  .replace(/url\(#([^)]+)\)/g, `url(#${name}-$1)`)
  .replace(/href="#([^"]+)"/g, `href="#${name}-$1"`)
  .replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" aria-hidden="true" ');

/** A drawn picture in layers. It leans towards the pointer, and a press plays a short scene. It plays once by itself when it is first seen. */
export function LivePicture({ svg, name, plays }: { svg: string; name: string; plays: string }) {
  const { reduce } = useMotion();
  const button = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setPlaying(false), PLAY_MS);
    return () => clearTimeout(timer);
  }, [playing]);

  useEffect(() => {
    if (reduce || !button.current) return;
    const seen = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { setPlaying(true); seen.disconnect(); } }, { threshold: 0.7 });
    seen.observe(button.current);
    return () => seen.disconnect();
  }, [reduce]);

  const lean = (x: number, y: number) => {
    button.current?.style.setProperty('--x', x.toFixed(3));
    button.current?.style.setProperty('--y', y.toFixed(3));
  };
  const follow = (e: PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    lean(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1);
  };
  const picture = <span className="lp-scene" dangerouslySetInnerHTML={{ __html: own(svg, name) }} />;

  if (reduce) return <div className="lp-live">{picture}</div>;
  return (
    <button ref={button} type="button" className="lp-live" data-playing={playing} aria-label={plays}
      onPointerMove={follow} onPointerLeave={() => lean(0, 0)} onPointerCancel={() => lean(0, 0)} onClick={() => setPlaying(true)}>
      {picture}
    </button>
  );
}
