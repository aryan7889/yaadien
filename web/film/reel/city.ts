/** The city: one lit room, high up in a tower full of other people's windows. */
import * as T from 'three';
import { bake, ball, block, cord, FAMILY, group, lathe, Person, pipe, type Pose, type V3 } from './clay.ts';
import { dice } from '../kit.ts';
import { world, type World } from './engine.ts';
import { dome, leaves, phone } from './home.ts';

export const cityState = { kabir: {} as Pose, warm: 0, held: true, buzz: 0 };
export const cityProps: { frame?: T.Mesh } = {};
const SHELL = '#33495e', INSIDE = '#48647a';

export function city(): World & { kabir: Person } {
  const w = world(['#4d7596', '#0f1b2a'], '#a9cdf0', 1.5, [6, 7, 11], 1.3, 1.25, [0, 1, 0.4], 6, 0.2), s = w.scene, still = new T.Group();
  s.add(dome('#5a7d96', '#2c4963', '#0d1826')); s.fog = new T.Fog('#2f4c66', 26, 150);
  // The room: open towards us.
  still.add(block(3.6, 0.12, 2.8, '#6d5540', { at: [0, -0.06, 0] }, 0.02), block(3.6, 0.12, 2.8, INSIDE, { at: [0, 2.46, 0] }, 0.02), block(0.12, 2.5, 2.8, INSIDE, { at: [-1.8, 1.2, 0] }, 0.02), block(0.12, 2.5, 2.8, INSIDE, { at: [1.8, 1.2, 0] }, 0.02), block(3.6, 2.5, 0.12, '#54728a', { at: [0, 1.2, -1.36] }, 0.02));
  // Shelf, books, plant, pictures, bed.
  still.add(block(1.15, 0.05, 0.24, '#8a6547', { at: [-0.95, 1.62, -1.18] })); ['#6db58d', '#e6d9b8', '#7fb4d6', '#d9a53f', '#a6d8b9', '#3f6d8c', '#e6d9b8'].forEach((c, i) => still.add(block(0.07 + (i % 3) * 0.015, 0.26 + (i % 4) * 0.035, 0.17, c, { at: [-1.42 + i * 0.098, 1.78 + (i % 4) * 0.017, -1.18] }, 0.01)));
  still.add(pipe(0.075, 0.055, 0.12, '#e9dcc0', { at: [-0.55, 1.7, -1.18] })); s.add(leaves([{ at: [-0.55, 1.86, -1.18], r: 0.12 }, { at: [1.45, 0.98, -0.95], r: 0.27 }], 60, 0.12, ['#5b9a6a', '#76b184', '#457a56'], 1)); still.add(pipe(0.17, 0.13, 0.32, '#e9dcc0', { at: [1.45, 0.17, -0.95] }), cord([[1.45, 0.3, -0.95], [1.47, 0.6, -0.95], [1.44, 0.9, -0.95]], 0.02, '#6b4a33'));
  // Its own window, with the rest of the city in it.
  still.add(block(1.15, 1.15, 0.05, '#dfe6e4', { at: [0.72, 1.55, -1.3] }), block(1.02, 1.02, 0.04, '#1c3a57', { at: [0.72, 1.55, -1.275], glow: 0.5 }, 0.01), block(0.04, 1.02, 0.05, '#dfe6e4', { at: [0.72, 1.55, -1.26] })); for (let i = 0; i < 26; i++) still.add(block(0.035, 0.045, 0.01, i % 3 ? '#ffdf94' : '#a9d5f0', { at: [0.27 + dice(i, 1) * 0.92, 1.1 + dice(i, 2) * 0.55, -1.25], glow: 1.4 }, 0.002));
  // The desk, seen from the front.
  still.add(block(2, 0.06, 0.68, '#a67c55', { at: [0, 0.74, 0.55] }, 0.02)); for (const x of [-0.9, 0.9]) still.add(block(0.06, 0.74, 0.6, '#7d5a3c', { at: [x, 0.36, 0.55] })); still.add(block(1.75, 0.34, 0.03, '#8d6848', { at: [0, 0.55, 0.84] }));
  still.add(block(0.5, 0.018, 0.34, '#aeb9bf', { at: [-0.2, 0.782, 0.5], metal: 0.5, rough: 0.35 }), block(0.5, 0.3, 0.014, '#aeb9bf', { at: [-0.2, 0.92, 0.73], turn: [0.42, 0, 0], metal: 0.5, rough: 0.35 }, 0.006), ball(0.02, '#e8f1f5', { at: [-0.2, 0.922, 0.742], size: [1, 1, 0.2], glow: 0.8 }));
  still.add(pipe(0.1, 0.11, 0.025, '#2f6b52', { at: [-0.8, 0.785, 0.5] }), cord([[-0.8, 0.79, 0.5], [-0.86, 1.02, 0.46], [-0.74, 1.24, 0.5]], 0.013, '#2f6b52'), lathe([[0.035, 0.1], [0.05, 0.09], [0.12, -0.02]], '#3f8a69', { at: [-0.7, 1.2, 0.52], turn: [0, 0, 0.5] }), ball(0.045, '#ffe2a0', { at: [-0.68, 1.18, 0.52], glow: 3 }));
  still.add(pipe(0.045, 0.04, 0.1, '#e6d9b8', { at: [0.42, 0.82, 0.68] })); for (let i = 0; i < 3; i++) still.add(block(0.26 - i * 0.02, 0.035, 0.19, ['#d9a53f', '#7fb4d6', '#e6d9b8'][i]!, { at: [-0.5, 0.79 + i * 0.036, 0.72], turn: [0, i * 0.2 - 0.1, 0] }, 0.006));
  still.add(block(0.5, 0.07, 0.46, '#25394c', { at: [0, 0.42, -0.02] }, 0.03), block(0.46, 0.55, 0.06, '#25394c', { at: [0, 0.85, -0.27] }, 0.03));
  // The tower's front, floor over floor.
  const COLS = 7, UP = 9, DOWN = 14, GX = 3.75, GY = 2.75;
  const shown: { x: number; y: number; n: number }[] = []; for (let r = -DOWN; r <= UP; r++) for (let c = -3; c <= 3; c++) if (r || c) shown.push({ x: c * GX, y: r * GY, n: (r + DOWN) * COLS + c + 3 });
  const many = (geo: T.BufferGeometry, m: T.Material, list: { at: V3; colour?: T.Color; size?: V3 }[], casts = true) => { const q = new T.InstancedMesh(geo, m, list.length), o = new T.Object3D(); list.forEach((l, i) => { o.position.set(...l.at); o.scale.set(...(l.size ?? [1, 1, 1])); o.updateMatrix(); q.setMatrixAt(i, o.matrix); if (l.colour) q.setColorAt(i, l.colour); }); q.castShadow = q.receiveShadow = casts; q.userData.live = true; q.frustumCulled = false; s.add(q); };
  const wallMat = new T.MeshStandardMaterial({ color: SHELL, roughness: 0.9 }), lit = new T.MeshBasicMaterial({ color: '#fff' }), cube = new T.BoxGeometry(1, 1, 1);
  many(cube, wallMat, [...shown.map(({ x, y }): { at: V3; size: V3 } => ({ at: [x, y + 1.2, 0.5], size: [GX, GY, 0.2] })), ...[-1, 1].map((k): { at: V3; size: V3 } => ({ at: [k * 1.84, 1.2, 1.35], size: [0.12, GY, 0.2] })), { at: [0, 2.52, 1.35], size: [GX, 0.22, 0.2] }, { at: [0, -0.12, 1.35], size: [GX, 0.22, 0.2] }]);
  many(cube, new T.MeshStandardMaterial({ color: '#486179', roughness: 0.9 }), Array.from({ length: UP + DOWN + 2 }, (_, i): { at: V3; size: V3 } => ({ at: [0, (i - DOWN) * GY - 0.17, 1.5], size: [GX * 7.1, 0.12, 0.62] })));
  const drapes: { at: V3; colour: T.Color; size: V3 }[] = [], glass: { at: V3; colour: T.Color; size: V3 }[] = [], frames: { at: V3; size: V3 }[] = [], tints = ['#ffd98a', '#ffe9b8', '#ffcf7a', '#bfe0ee', '#a6d8b9'];
  shown.forEach(({ x, y, n }) => { const on = dice(n, 5) < 0.55, k = on ? 0.35 + 0.7 * dice(n, 6) : 1; for (const d of [-0.86, 0.86]) { glass.push({ at: [x + d, y + 1.25, 0.61], size: [1.45, 1.75, 0.03], colour: new T.Color(on && dice(n, d > 0 ? 8 : 7) < 0.8 ? tints[Math.floor(dice(n, 9) * 5)]! : '#0f2031').multiplyScalar(k) }); frames.push({ at: [x + d, y + 1.25, 0.65], size: [0.04, 1.75, 0.05] }, { at: [x + d, y + 0.36, 0.67], size: [1.55, 0.06, 0.12] }); frames.push({ at: [x + d, y + 1.62, 0.65], size: [1.45, 0.035, 0.05] }); if (on) for (const e of [-1, 1]) { const wide = 0.16 + dice(n, 12 + d + e) * 0.3; drapes.push({ at: [x + d + e * (0.72 - wide / 2), y + 1.25, 0.632], size: [wide, 1.72, 0.01], colour: new T.Color(tints[Math.floor(dice(n, 9) * 5)]!).multiplyScalar(k * 0.42) }); } if (on && dice(n, 15 + d) < 0.5) drapes.push({ at: [x + d + (dice(n, 14) - 0.5) * 0.4, y + 0.62, 0.634], size: [0.5, 0.45, 0.01], colour: new T.Color('#3a4a58').multiplyScalar(k) }); } });
  many(cube, lit, glass, false); many(cube, lit, drapes, false); many(cube, new T.MeshStandardMaterial({ color: '#22384c', roughness: 0.8 }), frames);
  // Bars of the balconies.
  many(cube, new T.MeshStandardMaterial({ color: '#8fa9ba', roughness: 0.5, metalness: 0.3 }), shown.flatMap(({ x, y }): { at: V3; size: V3 }[] => [{ at: [x, y + 0.55, 1.78], size: [GX - 0.1, 0.035, 0.035] }, ...Array.from({ length: 15 }, (_, i): { at: V3; size: V3 } => ({ at: [x - 1.75 + i * 0.25, y + 0.22, 1.78], size: [0.018, 0.66, 0.018] }))]));
  // Other towers, near and far, and the road below.
  const towers: { at: V3; size: V3; colour: T.Color }[] = [], panes: { at: V3; size: V3; colour: T.Color }[] = [];
  for (let i = 0; i < 64; i++) { const side = i % 2 ? 1 : -1, d = 5 + dice(i, 2) * 90, x = side * (19 + dice(i, 1) * 42 + d * 0.18), h = 26 + dice(i, 3) * 46, wd = 7 + dice(i, 4) * 7, base = -42; towers.push({ at: [x, base + h / 2, -d], size: [wd, h, wd], colour: new T.Color(['#2b4358', '#263b4f', '#34506a'][i % 3]!) });
    for (let y = 0; y < h / 1.9 - 1; y++) for (let k = 0; k < 5; k++) if (dice(i * 97 + y * 7 + k, 6) < 0.42) panes.push({ at: [x + (k - 2) * wd * 0.18, base + 1.6 + y * 1.9, -d + wd / 2 + 0.05], size: [wd * 0.11, 0.95, 0.06], colour: new T.Color(tints[Math.floor(dice(y + k, i) * 5)]!).multiplyScalar(0.4 + 0.7 * dice(i + y, k)) }); }
  many(cube, new T.MeshStandardMaterial({ roughness: 0.9 }), towers, false); many(cube, lit, panes, false);
  s.add(bake(still));
  const cars = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: '#fff' }), 70), o = new T.Object3D(), cc = new T.Color(); for (let i = 0; i < 70; i++) cars.setColorAt(i, cc.set(i % 2 ? '#ff7a66' : '#fff1cf').multiplyScalar(2.2)); cars.frustumCulled = false; s.add(cars);

  const lamp = new T.PointLight('#ffcf87', 1.6, 6, 1.6), blue = new T.PointLight('#a9d9f0', 0.9, 2.4, 1.5), room = new T.PointLight('#ffd9a0', 1, 9, 1.3); lamp.position.set(-0.6, 1.15, 0.72); blue.position.set(-0.2, 1, 0.46); room.position.set(0.3, 2.1, 0.95); s.add(lamp, blue, room);
  const kabir = new Person(FAMILY.kabir); kabir.root.position.set(0, 0.47, 0.03); s.add(kabir.root);
  const cell = phone('#d5f0e0', 1.5); s.add(cell);
  // The family's photo, always on the desk.
  const frame = group({ at: [0.72, 0.91, 0.62], turn: [-0.16, -0.3, 0], live: true }, block(0.36, 0.29, 0.025, '#e6d9b8')); const print = new T.Mesh(new T.PlaneGeometry(0.31, 0.24), new T.MeshStandardMaterial({ roughness: 0.4, color: '#fff' })); print.position.z = 0.014; frame.add(print); s.add(frame); cityProps.frame = print;
  w.update = (t) => {
    const { warm } = cityState; lamp.intensity = 1.6 + warm * 1.6; room.intensity = 1 + warm * 2.6; blue.intensity = 0.9;
    for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, z = ((dice(i, 1) * 130 + t * (10 + dice(i, 2) * 7) * side + 1300) % 130) - 100; o.position.set(side * (15.5 + (i % 3) * 1.2) + side * 1.6, -38, z); o.scale.set(0.3, 0.22, 0.9); o.updateMatrix(); cars.setMatrixAt(i, o.matrix); } cars.instanceMatrix.needsUpdate = true;
    kabir.pose(t, cityState.kabir, 4);
    // The phone is in the hand, or lies on the desk and hums.
    if (cityState.held) { kabir.root.updateMatrixWorld(true); kabir.hand(1).getWorldPosition(cell.position); cell.position.add(new T.Vector3(-0.03, 0.06, 0.03)); cell.rotation.set(-0.35, Math.PI + 0.35, 0.08); } else { cell.position.set(0.33 + Math.sin(t * 130) * 0.004 * cityState.buzz, 0.785, 0.62); cell.rotation.set(-Math.PI / 2, 0, 0.2 + Math.sin(t * 110) * 0.02 * cityState.buzz); }
  };
  return Object.assign(w, { kabir });
}
