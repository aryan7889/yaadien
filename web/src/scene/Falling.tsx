import { useEffect, useRef } from 'react';
import { useMotion } from '../story/dotHelpers.ts';
import { dice } from './Scenery';

const FADE_MS = 2300;

/** Snow or rain, all on one canvas: hundreds of moving page elements would keep a phone too busy while it records. */
export function Falling({ kind, on, W, H }: { kind: 'snow' | 'rain'; on: boolean; W: number; H: number }) {
  const ref = useRef<HTMLCanvasElement>(null), { reduce } = useMotion();
  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext('2d')!, sharp = Math.min(devicePixelRatio, 2);
    const clear = () => { canvas.width = 0; };
    if (!on) { const timer = setTimeout(clear, FADE_MS); return () => clearTimeout(timer); }
    canvas.width = W * sharp;
    canvas.height = H * sharp;
    g.scale(sharp, sharp);
    const colour = getComputedStyle(canvas).color, count = Math.ceil(W / (kind === 'snow' ? 10 : 7));
    let raf = 0;
    const draw = (ms: number) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = g.strokeStyle = colour;
      g.lineWidth = 2;
      for (let i = 0; i < count; i++) {
        if (kind === 'snow') {
          const way = (dice(i, 24) + ms / 1000 * 2 / (7 + dice(i, 23) * 9)) % 1, size = 1.25 + dice(i, 22) * 2.5;
          g.globalAlpha = 0.85;
          g.beginPath();
          g.arc(dice(i, 20) * W + Math.sin(way * Math.PI) * (dice(i, 25) - 0.5) * 80, way * (H + 10) - 5, size, 0, 7);
          g.fill();
        } else {
          const way = (dice(i, 34) + ms / 1000 * 2 / (0.7 + dice(i, 33) * 0.5)) % 1, x = dice(i, 30) * W * 1.04, y = way * (H + 30) - 30;
          g.globalAlpha = 0.55;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - 4, y + 25);
          g.stroke();
        }
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw(reduce ? 0 : performance.now());
    return () => cancelAnimationFrame(raf);
  }, [kind, on, W, H, reduce]);
  return <canvas ref={ref} className="sc-fall" data-is={kind} style={{ width: W, height: H }} />;
}
