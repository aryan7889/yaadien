import { useEffect, useState } from 'react';
import { Scenery } from './Scenery';
import './scene.css';

const size = () => ({ W: document.documentElement.clientWidth, H: innerHeight });

/** The city on Diwali night behind a whole page. It stays in place while the page scrolls. Only decoration, so screen readers skip it. */
export function Night() {
  const [{ W, H }, setSize] = useState(size);
  useEffect(() => {
    // A phone's address bar comes and goes while scrolling; the city should not jump with it.
    const read = () => setSize((old) => { const next = size(); return next.W === old.W && Math.abs(next.H - old.H) < 120 ? old : next; });
    addEventListener('resize', read);
    return () => removeEventListener('resize', read);
  }, []);
  // The floor of the city is a little above the lower edge of its picture, because a panel covers it on the recording page.
  return <div className="night" aria-hidden="true" style={{ height: H }}><Scenery W={W} H={H + 36} l={W / 2} r={W / 2} t={0} b={H * 0.8} side={W / 2} wide={W > 900} narrow={W < 700} /></div>;
}
