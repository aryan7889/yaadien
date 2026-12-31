/** Thumbnails for the film, 1280 by 720. With the server of the film running, open /film/thumbnail.html?n=1 (or 2, 3, 4), or let a hidden browser photograph it. */
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/red-hat-display';
import '../src/styles/tokens.css';
import { thread } from './finale.ts';
import { at, box, C, dice, face, FACES, fill, glow, line, play, plain, TAU, TEXT, voice, type Name } from './kit.ts';
import { city, load, photo } from './scenes.ts';
import { H, W } from './timing.ts';

const g = document.querySelector('canvas')!.getContext('2d')!;
await Promise.all(["800 40px 'Red Hat Display Variable'", "700 40px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f)));
await load(document.querySelector('.tale')!);

const brand = (x: number, y: number, colour: string, mark = C.leaf) => { [[5, 6], [11, 14], [17, 20], [23, 8]].forEach(([a, h]) => line(g, [[x + a! * 3.4 - 17, y - h! * 1.9], [x + a! * 3.4 - 17, y + h! * 1.9]], mark, 10)); plain(g, 'Do Yaadein', x + 102, y + 22, 900, { size: 66, colour }); };

const IDEAS: Record<string, () => void> = {
  /** Four people side by side, one memory. */
  1() {
    const who: [Name, string][] = [['Nani', '#1f5a42'], ['Papa', '#8fc3df'], ['Meera', '#f0c76a'], ['Kabir', '#2b4a86']];
    who.forEach(([name, colour], i) => {
      const w = W / 4, x = i * w, f = FACES[name]; g.save(); g.beginPath(); g.rect(x, 0, w + 1, H); g.clip(); g.fillStyle = colour; g.fillRect(x, 0, w + 1, H);
      // The same face as everywhere, without its circle, as large as the strip.
      g.translate(x + w / 2, 800); g.scale(17.5, 17.5); g.translate(-20, -20);
      const part = (d: string, c: string) => { g.fillStyle = c; g.fill(new Path2D(d)); };
      if (f.long) part('M9 36C6 8 14 5 20 5s14 3 11 31Z', f.hair);
      part('M4 42c0-10 7-13 16-13s16 3 16 13Z', name === 'Nani' ? '#a6d8b9' : name === 'Papa' ? '#1b3147' : name === 'Meera' ? '#1f5a42' : '#f1ebdd'); part('M16 24h8v6c0 4-8 4-8 0Z', f.skin); g.fillStyle = f.skin; g.beginPath(); g.ellipse(20, 19, 8, 9.5, 0, 0, TAU); g.fill();
      part('M11 18C10 7 16 6 21 6c7 0 9 5 8 12-2-5-6-7-9-7-3 3-6 4-9 7Z', f.hair); [17, 23].forEach((a) => { g.fillStyle = '#24110c'; g.beginPath(); g.arc(a, 19.5, 0.9, 0, TAU); g.fill(); });
      g.fillStyle = '#5a1f1c'; g.beginPath(); g.ellipse(20, 24.2, 1.9 - (i % 2) * 0.5, 1.1 + (i % 2) * 0.6, 0, 0, TAU); g.fill(); g.restore();
    });
    box(g, 90, 70, W - 180, 330, 48, C.paper, 50); g.fillStyle = C.paper; [240, 720, 1200, 1680].forEach((x) => { g.beginPath(); g.moveTo(x - 46, 396); g.lineTo(x + 46, 396); g.lineTo(x, 468); g.fill(); });
    plain(g, '1 memory. 4 stories.', W / 2, 295, W, { size: 178, align: 'center', colour: C.ink, track: -0.045 });
  },
  /** One photo, torn in two. */
  2() {
    fill(g, C.deep); glow(g, W / 2, H / 2, 900, C.lit, 0.35);
    const edge = Array.from({ length: 15 }, (_, i): [number, number] => [(dice(i, 21) - 0.5) * 90, -620 + (i * 1240) / 14]);
    [-1, 1].forEach((side) => at(g, W / 2 + side * 235, H / 2, () => {
      const shape = () => { g.beginPath(); edge.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(side * 1100, 620); g.lineTo(side * 1100, -620); g.closePath(); };
      g.save(); g.shadowColor = '#000c'; g.shadowBlur = 60; g.fillStyle = C.paper; g.translate(-side * 26, 0); shape(); g.fill(); g.restore();
      g.save(); shape(); g.clip(); photo(g, 0, -960, -620, 1920, 1240); if (side > 0) { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#777'; g.fillRect(-100, -620, 1300, 1240); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(10,18,28,.5)'; g.fillRect(-100, -620, 1300, 1240); } g.restore();
    }, { turn: side * 0.045 }));
    const low = g.createLinearGradient(0, H, 0, 420); low.addColorStop(0, 'rgba(10,18,28,.96)'); low.addColorStop(0.5, 'rgba(10,18,28,.72)'); low.addColorStop(1, 'rgba(10,18,28,0)'); fill(g, low);
    face(g, 'Papa', 380, 330, 165, C.ivory); face(g, 'Nani', 1540, 330, 165, C.lit);
    plain(g, 'What did you miss?', W / 2, 960, W, { size: 214, align: 'center', colour: C.ivory, track: -0.045 });
  },
  /** A play button that is a window into the memory. */
  3() {
    fill(g, C.paper); g.save(); g.lineJoin = 'round';
    const shape = new Path2D('M1050 130 L1790 540 L1050 950 Z'); g.shadowColor = '#1b2c3d55'; g.shadowBlur = 60; g.shadowOffsetY = 24; g.strokeStyle = C.green; g.lineWidth = 120; g.stroke(shape); g.restore();
    g.save(); g.clip(shape); photo(g, 1, 880, 110, 1240, 860); g.restore();
    brand(100, 150, C.ink, C.green);
    plain(g, 'Press play', 92, 500, 1200, { size: 190, colour: C.ink, track: -0.045 }); plain(g, 'on a memory.', 92, 680, 1200, { size: 150, colour: C.green, track: -0.045 });
    voice(g, 100, 850, 760, 150, C.green, { seed: 4, gap: 27 });
  },
  /** A face on a glowing card, in front of the city. */
  4() {
    city(g, 18, 4);
    const shade = g.createLinearGradient(0, 0, W, 0); shade.addColorStop(0, 'rgba(10,18,28,.9)'); shade.addColorStop(0.55, 'rgba(10,18,28,.62)'); shade.addColorStop(1, 'rgba(10,18,28,.3)'); fill(g, shade);
    glow(g, 1430, 500, 900, C.gold, 0.6); thread(g, 1180, W + 40, 480, 2.2, 130, C.lit);
    at(g, 1420, 520, () => {
      box(g, -330, -410, 660, 800, 14, C.paper, 70);
      const lamp = g.createRadialGradient(0, -120, 0, 0, -90, 420); lamp.addColorStop(0, '#fff3cf'); lamp.addColorStop(1, '#f0c76a'); g.fillStyle = lamp; g.fillRect(-294, -374, 588, 560);
      face(g, 'Nani', 0, -90, 232, C.green); play(g, -226, 288, 62, C.green, C.ivory); voice(g, -136, 288, 420, 110, C.green, { seed: 4, gap: 21 });
    }, { turn: 0.06 });
    brand(112, 150, C.ivory);
    plain(g, 'Keep', 100, 500, 1200, { size: 250, colour: C.ivory, track: -0.045 }); plain(g, 'their voice.', 100, 730, 1200, { size: 190, colour: C.lit, track: -0.045 });
    plain(g, 'Family memories, in their own voices', 110, 850, 1000, { size: 50, weight: 700, font: TEXT, colour: C.mint });
  },
};
IDEAS[new URLSearchParams(location.search).get('n') ?? '1']!();
