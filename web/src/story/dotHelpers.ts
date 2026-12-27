/** What the dot component expects around it: motion settings and a colour reader. */
import { useSyncExternalStore } from 'react';

export const motionSpec = { spring: { layout: { visualDuration: 0.55 }, emphasis: { visualDuration: 0.9 } } };
const spec = { tempo: 1 };

const still = matchMedia('(prefers-reduced-motion: reduce)');
const listen = (changed: () => void) => { still.addEventListener('change', changed); return () => still.removeEventListener('change', changed); };
export const useMotion = () => ({ reduce: useSyncExternalStore(listen, () => still.matches), scale: 1, spec });

/** Any CSS colour, or the name of a token, as red, green and blue from 0 to 1. */
export function cssColor(color: string, el: Element): [number, number, number] {
  const probe = document.createElement('i');
  probe.style.color = color.startsWith('--') ? `var(${color})` : color;
  el.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d')!;
  g.fillStyle = resolved;
  g.fillRect(0, 0, 1, 1);
  const [r = 0, green = 0, b = 0] = g.getImageData(0, 0, 1, 1).data;
  return [r / 255, green / 255, b / 255];
}
