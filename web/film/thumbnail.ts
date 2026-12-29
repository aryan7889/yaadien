/** The film's thumbnail, 1280 by 720. With the server of the film running, open /film/thumbnail.html or let a hidden browser photograph it. */
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import '../src/styles/tokens.css';
import { thread } from './finale.ts';
import { at, box, C, face, glow, line, play, plain, TEXT, voice } from './kit.ts';
import { city, load } from './scenes.ts';
import { H, W } from './timing.ts';

const g = document.querySelector('canvas')!.getContext('2d')!;
await Promise.all(["800 40px 'Red Hat Display Variable'", "700 40px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f)));
await load(document.querySelector('.tale')!);

city(g, 18, 4);
const shade = g.createLinearGradient(0, 0, W, 0); shade.addColorStop(0, 'rgba(10,18,28,.9)'); shade.addColorStop(0.55, 'rgba(10,18,28,.62)'); shade.addColorStop(1, 'rgba(10,18,28,.3)'); g.fillStyle = shade; g.fillRect(0, 0, W, H);

// The card with a voice in it.
glow(g, 1430, 500, 900, C.gold, 0.6);
thread(g, 1180, W + 40, 480, 2.2, 130, C.lit);
at(g, 1420, 520, () => {
  box(g, -330, -410, 660, 800, 14, C.paper, 70);
  const lamp = g.createRadialGradient(0, -120, 0, 0, -90, 420); lamp.addColorStop(0, '#fff3cf'); lamp.addColorStop(1, '#f0c76a'); g.fillStyle = lamp; g.fillRect(-294, -374, 588, 560);
  face(g, 'Nani', 0, -90, 232, C.green);
  play(g, -226, 288, 62, C.green, C.ivory); voice(g, -136, 288, 420, 110, C.green, { seed: 4, gap: 21 });
}, { turn: 0.06 });

[[5, 6], [11, 14], [17, 20], [23, 8]].forEach(([x, h]) => line(g, [[112 + x! * 3.4 - 17, 150 - h! * 1.9], [112 + x! * 3.4 - 17, 150 + h! * 1.9]], C.leaf, 10));
plain(g, 'Do Yaadein', 214, 172, 900, { size: 66, colour: C.ivory });
plain(g, 'Keep', 100, 500, 1200, { size: 250, colour: C.ivory, track: -0.045 });
plain(g, 'their voice.', 100, 730, 1200, { size: 190, colour: C.lit, track: -0.045 });
plain(g, 'Family memories, in their own voices', 110, 850, 1000, { size: 50, weight: 700, font: TEXT, colour: C.mint });
document.title = 'ready';
