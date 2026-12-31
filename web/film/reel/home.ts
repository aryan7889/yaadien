/** The village home: a small house with a tiled roof, a mango tree, and three people in the evening sun. */
import * as T from 'three';
import { bake, ball, block, cord, FAMILY, group, lathe, mould, Person, pipe, solid, type Pose, type V3 } from './clay.ts';
import { dice, mix } from '../kit.ts';
import { ellipsoid, join, noise } from '../../scripts/crowd/sdf.ts';
import { world, type World } from './engine.ts';

export const homeState = { papa: {} as Pose, maa: {} as Pose, nani: {} as Pose, group: false, close: false, basil: true, frame: null as T.Texture | null };
const WALL = '#e9dcc0', LOW = '#7fae95', WOOD = '#6b4a33', GREEN = '#2f6b52';

/** A painted sky all around. */
export function dome(low: string, mid: string, high: string, r = 190) {
  const g = new T.SphereGeometry(r, 48, 32), p = g.attributes.position!, c: number[] = [], a = new T.Color(low), b = new T.Color(mid), d = new T.Color(high), x = new T.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r; y < 0.16 ? x.copy(a).lerp(b, Math.max(0, y / 0.16)) : x.copy(b).lerp(d, Math.min(1, (y - 0.16) / 0.5)); c.push(x.r * 1.8, x.g * 1.8, x.b * 1.8); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false })); m.userData.live = true; return m;
}
export function leaves(spots: { at: V3; r: number }[], each: number, size: number, colours: string[], squash = 0.8) {
  const m = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), new T.MeshStandardMaterial({ roughness: 0.7 }), spots.length * each), o = new T.Object3D(), c = new T.Color(); let n = 0;
  spots.forEach((s, k) => { for (let i = 0; i < each; i++) {
    const y = 1 - (2 * (i + 0.5)) / each, a = i * 2.39996 + k, w = Math.sqrt(1 - y * y), r = s.r * (0.82 + 0.25 * dice(i, k + 1)), d = new T.Vector3(Math.cos(a) * w, y * squash, Math.sin(a) * w);
    o.position.set(...s.at).addScaledVector(d, r); o.lookAt(o.position.clone().add(d)); o.rotateZ(dice(i, 3 + k) * 6); o.rotateX(0.7 * (dice(i, 5) - 0.3)); const q = size * (0.7 + 0.6 * dice(i, k + 9)); o.scale.set(q * 0.42, q, q * 0.14); o.updateMatrix(); m.setMatrixAt(n, o.matrix);
    m.setColorAt(n++, c.set(colours[Math.floor(dice(i, k + 4) * colours.length)]!).multiplyScalar(0.75 + 0.35 * (y * 0.5 + 0.5) + 0.12 * dice(i, 8)));
  } });
  m.castShadow = m.receiveShadow = true; m.userData.live = true; return m;
}
const tiles = (w: number, from: V3, to: V3) => {
  const g = new T.Group(), a = new T.Vector3(...from), b = new T.Vector3(...to), d = b.clone().sub(a), long = d.length(), tilt = Math.atan2(d.z, -d.y), n = Math.round(w / 0.17), rows = Math.round(long / 0.34);
  for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) {
    const q = a.clone().addScaledVector(d, (k + 0.5) / rows); const c = ['#a9674c', '#9a5a43', '#b57555', '#8f5440'][Math.floor(dice(i * 31 + k, 2) * 4)]!;
    g.add(solid(TILE, c, { at: [from[0] - w / 2 + (i + 0.5) * (w / n), q.y + 0.02 + dice(i + k * 9, 3) * 0.015, q.z], turn: [Math.PI - tilt + 0.05, 0, 0], rough: 0.85 }));
  }
  g.add(block(w, 0.05, long, '#5d4030', { at: [from[0], (from[1] + to[1]) / 2 - 0.06, (from[2] + to[2]) / 2], turn: [Math.PI / 2 - tilt, 0, 0] })); return g;
};
const TILE = new T.CylinderGeometry(0.082, 0.1, 0.4, 10, 1);
const pot = (at: V3, s: number, colour = '#a8674a') => lathe([[0.001, 0], [0.12, 0.01], [0.22, 0.1], [0.24, 0.2], [0.17, 0.32], [0.1, 0.37], [0.13, 0.42], [0.115, 0.42], [0.08, 0.37]], colour, { at, size: s });
const palm = (x: number, z: number, h: number) => { const g = group({ at: [x, 0, z] }, cord([[0, 0, 0], [0.15, h * 0.5, 0], [0.5, h, 0]], 0.1, '#5b4a3c')); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.add(solid(new T.SphereGeometry(1, 10, 6), '#4c7a57', { at: [0.5 + Math.cos(a) * 0.75, h - 0.1, Math.sin(a) * 0.75], turn: [0, -a, -0.45], size: [0.95, 0.05, 0.2] })); } return g; };
const hut = (x: number, z: number, turn: number, s: number, wall: string) => group({ at: [x, 0, z], turn: [0, turn, 0], size: s }, block(3, 1.7, 2.2, wall, { at: [0, 0.85, 0] }), block(0.6, 1.1, 0.05, GREEN, { at: [-0.5, 0.55, 1.11] }), block(0.5, 0.5, 0.05, '#ffdf94', { at: [0.7, 0.95, 1.11], glow: 0.9 }),
  block(3.5, 0.09, 1.75, '#94573f', { at: [0, 2.05, 0.78], turn: [0.62, 0, 0] }), block(3.5, 0.09, 1.75, '#94573f', { at: [0, 2.05, -0.78], turn: [-0.62, 0, 0] }));
export const phone = (glow = '#bfe6d0', power = 1.3) => group({ live: true }, block(0.092, 0.18, 0.012, '#141d27', { rough: 0.3 }, 0.014), block(0.082, 0.166, 0.004, glow, { at: [0, 0, 0.006], glow: power }, 0.012));

export function home(): World & { papa: Person; maa: Person; nani: Person } {
  const w = world(['#b4d0e2', '#efc88d'], '#ffdba6', 4.4, [-7, 5.4, 9], 1, 1.7, [0, 0.8, 0.4], 6.2, 0.22), s = w.scene, still = new T.Group();
  s.add(dome('#ffdf9f', '#f6d6a6', '#79adc4')); s.fog = new T.Fog('#f3d6a2', 18, 95);
  // Ground: earth in the yard, grass around it.
  const earth = new T.PlaneGeometry(120, 120, 240, 240); earth.rotateX(-Math.PI / 2); const p = earth.attributes.position!, col: number[] = [], c = new T.Color(), sand = new T.Color('#c9a273'), grass = new T.Color('#7d9a58');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x * 0.8, z - 1.2) - 4.6 + (noise(x * 0.8, 0, z * 0.8) - 0.5) * 2.2, path = Math.abs(x + 0.4 - Math.sin(z * 0.35) * 1.2) - 1.1, k = Math.min(1, Math.max(0, Math.min(d, z > 2 ? path : 9) / 0.8 + 0.5)); p.setY(i, k * 0.06 * noise(x * 2, 1, z * 2)); c.copy(sand).lerp(grass, k).multiplyScalar(0.86 + 0.24 * noise(x * 3, 2, z * 3)); col.push(c.r, c.g, c.b); }
  earth.setAttribute('color', new T.Float32BufferAttribute(col, 3)); earth.computeVertexNormals(); const ground = new T.Mesh(earth, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; ground.userData.live = true; s.add(ground);
  s.add(leaves(Array.from({ length: 60 }, (_, i): { at: V3; r: number } => { const a = i * 2.4, r = 5 + dice(i, 1) * 9; return { at: [Math.cos(a) * r, 0, Math.sin(a) * r * 0.9 + 1.4], r: 0.16 }; }).filter((q) => q.at[2] < 5.5 || Math.abs(q.at[0]) > 2.6), 16, 0.14, ['#7fa05a', '#6b8f4f', '#93ad63'], 1.1));

  // The house.
  still.add(block(5.8, 0.48, 3.9, '#c08c66', { at: [0, 0.24, -1.05] }, 0.06), block(1.3, 0.24, 0.42, '#b58260', { at: [-1.2, 0.12, 1.05] }, 0.05));
  still.add(block(5.2, 2, 2.3, WALL, { at: [0, 1.45, -1.65] }, 0.05), block(5.22, 0.62, 2.32, LOW, { at: [0, 0.78, -1.65] }, 0.05));
  for (let i = 0; i < 27; i++) still.add(ball(0.024, '#f4ecd8', { at: [-2.5 + i * 0.192, 1.13, -0.485], size: [1, 1, 0.3] }));
  still.add(block(1.02, 1.62, 0.1, WOOD, { at: [-1.2, 1.29, -0.48] }), block(0.42, 1.48, 0.08, GREEN, { at: [-1.42, 1.24, -0.43] }), block(0.42, 1.48, 0.08, GREEN, { at: [-0.98, 1.24, -0.43] })); for (const x of [-1.42, -0.98]) for (const y of [0.9, 1.55]) still.add(block(0.28, 0.46, 0.03, '#3f836a', { at: [x, y, -0.385] }));
  for (let i = 0; i < 13; i++) { const a = Math.PI * (i / 12); still.add(ball(0.055, i % 2 ? '#e9b13f' : '#e58d3a', { at: [-1.2 - Math.cos(a) * 0.52, 2.14 - Math.sin(a) * 0.16, -0.4] })); }
  still.add(block(1.05, 0.95, 0.09, WOOD, { at: [1.15, 1.5, -0.48] }), block(0.9, 0.8, 0.06, '#ffd98a', { at: [1.15, 1.5, -0.44], glow: 1.15 }, 0.01)); for (const x of [-0.3, -0.1, 0.1, 0.3]) still.add(pipe(0.013, 0.013, 0.85, '#4b3527', { at: [1.15 + x, 1.5, -0.39] })); for (const k of [-1, 1]) still.add(block(0.46, 0.95, 0.05, GREEN, { at: [1.15 + k * 0.72, 1.5, -0.33], turn: [0, -k * 0.5, 0] }));
  for (const x of [-2.6, -0.35, 2.6]) still.add(pipe(0.065, 0.075, 1.75, WOOD, { at: [x, 1.34, 0.72] }), block(0.24, 0.1, 0.24, '#8a5f42', { at: [x, 0.53, 0.72] }), block(0.3, 0.09, 0.2, '#7d563b', { at: [x, 2.18, 0.72] }));
  still.add(block(5.6, 0.12, 0.13, WOOD, { at: [0, 2.27, 0.72] }), tiles(6.1, [0, 3.5, -1.65], [0, 2.17, 1.12]), tiles(6.1, [0, 3.5, -1.65], [0, 2.2, -3.4])); for (let i = 0; i < 16; i++) still.add(pipe(0.12, 0.12, 0.42, '#a9674c', { at: [-2.9 + i * 0.387, 3.56, -1.65], turn: [0, 0, Math.PI / 2] }));
  // The clay stove, with a pot on it.
  still.add(mould(join(0.12, ellipsoid(-0.22, 0.16, 0, 0.1, 0.24, 0.24), ellipsoid(0.22, 0.16, 0, 0.1, 0.24, 0.24), ellipsoid(0, 0.18, -0.2, 0.26, 0.24, 0.09)), [-0.45, -0.1, -0.4], [0.45, 0.5, 0.35], 0.022, '#b27a56', { at: [-1.55, 0, 2.15] }));
  still.add(lathe([[0.001, 0], [0.17, 0.02], [0.23, 0.12], [0.22, 0.24], [0.24, 0.26], [0.22, 0.27], [0.205, 0.24], [0.2, 0.2], [0.001, 0.2]], '#9aa4a8', { at: [-1.55, 0.4, 2.15], metal: 0.6, rough: 0.35 }), pipe(0.195, 0.195, 0.01, '#e2b24d', { at: [-1.55, 0.6, 2.15], rough: 0.4 }));
  for (let i = 0; i < 4; i++) still.add(pipe(0.028, 0.034, 0.6, '#6a4a34', { at: [-1.62 + i * 0.05, 0.05 + (i % 2) * 0.04, 2.5], turn: [Math.PI / 2 - 0.12, i * 0.12 - 0.2, 0] }, 8));
  still.add(block(0.42, 0.42, 0.36, '#8a6547', { at: [-2.16, 0.24, 2] }, 0.05), pot([-2.75, 0, 1.5], 1.3), pot([-2.35, 0, 1.25], 0.95, '#96583f'), pot([2.35, 0.48, 0.35], 0.8));
  still.add(pipe(0.2, 0.17, 0.06, '#c9ced0', { at: [-1.05, 0.04, 2.35], metal: 0.6, rough: 0.35 })); for (let i = 0; i < 4; i++) still.add(pipe(0.145, 0.145, 0.014, '#e3c08a', { at: [-1.05, 0.075 + i * 0.016, 2.35] }), ball(0.02, '#a87840', { at: [-1.1 + i * 0.03, 0.13, 2.33 + (i % 2) * 0.05], size: [1, 0.15, 1] }));
  // The string bed.
  const bed = group({ at: [1.75, 0, 1.95], turn: [0, -0.22, 0] }); for (const x of [-0.85, 0.85]) for (const z of [-0.4, 0.4]) bed.add(pipe(0.045, 0.055, 0.56, WOOD, { at: [x, 0.28, z] })); for (const z of [-0.4, 0.4]) bed.add(pipe(0.036, 0.036, 1.8, '#7d563b', { at: [0, 0.44, z], turn: [0, 0, Math.PI / 2] })); for (const x of [-0.85, 0.85]) bed.add(pipe(0.036, 0.036, 0.86, '#7d563b', { at: [x, 0.44, 0], turn: [Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 21; i++) bed.add(block(0.062, 0.018, 0.8, i % 3 ? '#efe4c8' : '#6fa587', { at: [-0.78 + i * 0.078, 0.455, 0] }, 0.005)); for (let i = 0; i < 9; i++) bed.add(block(1.66, 0.014, 0.05, '#e6d7b4', { at: [0, 0.463, -0.34 + i * 0.085] }, 0.004)); bed.add(block(0.34, 0.13, 0.62, '#3f7a63', { at: [0.66, 0.54, 0] }, 0.06)); still.add(bed);
  // The holy basil in its painted stand, hens, a bicycle, washing on a line.
  const basil = group({ live: true }, block(0.52, 0.62, 0.52, '#f0e4c9', { at: [0.55, 0.31, 3.15] }, 0.04), block(0.62, 0.09, 0.62, '#3f7a63', { at: [0.55, 0.64, 3.15] }), block(0.62, 0.09, 0.62, '#3f7a63', { at: [0.55, 0.05, 3.15] }), ball(0.09, '#c4694a', { at: [0.55, 0.34, 3.42], size: [1, 1, 0.12] }), leaves([{ at: [0.55, 0.92, 3.15], r: 0.22 }, { at: [0.5, 1.12, 3.15], r: 0.13 }], 170, 0.06, ['#4f8a55', '#6aa065', '#3f7549'], 1.1)); s.add(basil);
  const wheel = (x: number) => { const g = group({ at: [x, 0.34, 0] }, solid(new T.TorusGeometry(0.31, 0.02, 8, 40), '#22282c')); for (let i = 0; i < 8; i++) g.add(pipe(0.004, 0.004, 0.6, '#aab4b8', { turn: [0, 0, (i * Math.PI) / 8] }, 6)); return g; };
  still.add(group({ at: [3.25, 0, 0.9], turn: [0.12, -0.9, 0] }, wheel(-0.5), wheel(0.5), cord([[-0.5, 0.34, 0], [-0.2, 0.75, 0]], 0.018, '#2f5f7c'), cord([[-0.2, 0.75, 0], [0.35, 0.74, 0]], 0.018, '#2f5f7c'), cord([[-0.2, 0.75, 0], [0, 0.32, 0], [0.35, 0.7, 0]], 0.018, '#2f5f7c'), cord([[0.5, 0.34, 0], [0.32, 0.92, 0]], 0.018, '#2f5f7c'), cord([[0.2, 0.92, 0.24], [0.34, 0.94, 0], [0.2, 0.92, -0.24]], 0.014, '#9aa4a8'), block(0.26, 0.06, 0.14, '#4a3226', { at: [-0.22, 0.83, 0] })));
  still.add(pipe(0.03, 0.04, 1.9, WOOD, { at: [-4.7, 0.95, -0.2] }), cord([[-4.7, 1.8, -0.2], [-3.7, 1.7, -0.3], [-2.6, 1.85, -0.45]], 0.008, '#e8e0cc'));
  // Neighbours, palms and hills.
  still.add(hut(-8.5, -5.5, 0.5, 1.05, '#d9c6a0'), hut(8.8, -6.5, -0.5, 1.1, '#cfd6bf'), hut(-13, 2, 1.1, 1, '#d8bd97'), hut(13, -13, -0.3, 1.2, '#e0cfae'), hut(-3, -15, 0.1, 1.2, '#cfc3a2'), palm(-6, -4, 5.2), palm(7, -9, 6.4), palm(-11, -9, 6), palm(11.5, -4, 5));
  for (let i = 0; i < 9; i++) still.add(solid(new T.SphereGeometry(1, 32, 16), ['#7d9a72', '#8aa583', '#94aa93'][i % 3]!, { at: [-52 + i * 13, -2, -42 - (i % 3) * 13], size: [15 + dice(i, 1) * 8, 8 + dice(i, 2) * 7, 9], rough: 1 }));
  // The mango tree.
  still.add(mould((x, y, z) => join(0.25, (a, b, c2) => Math.hypot(a - 0.18 * Math.sin(b * 1.1), c2) - (0.24 - b * 0.035) - 0.12 * Math.exp(-b * 4), (a, b, c2) => { const t = Math.min(1, Math.max(0, (b - 1.7) / 1.3)); return Math.hypot(a - 0.15 + t * 1.1, c2 - t * 0.4, Math.max(0, b - 3, 1.7 - b)) - 0.11; }, (a, b, c2) => { const t = Math.min(1, Math.max(0, (b - 1.7) / 1.3)); return Math.hypot(a - 0.15 - t * 1, c2 + t * 0.2, Math.max(0, b - 3, 1.7 - b)) - 0.11; })(x, y, z) + 0.02 * Math.sin(Math.atan2(z, x) * 9 + y * 2), [-1.4, 0, -0.8], [1.6, 3.2, 1], 0.05, '#6b4f3b', { at: [3.9, 0, -1.1] }));
  const crown: { at: V3; r: number }[] = [[0, 3.7, 0, 1.25], [-1.25, 3.25, 0.45, 0.95], [1.2, 3.35, 0, 1], [0.2, 3.1, 0.95, 0.9], [-0.5, 4.4, -0.2, 0.9], [0.8, 4.3, 0.1, 0.8], [0, 3.4, -1, 1]].map(([x, y, z, r]) => ({ at: [3.9 + x!, y!, -1.1 + z!], r: r! }));
  s.add(leaves(crown, 760, 0.17, ['#4c7f4e', '#5b9158', '#3e6d47', '#76a35c'])); for (const q of crown) still.add(ball(q.r * 0.84, '#335a3c', { at: q.at, size: [1, 0.8, 1] }));
  for (let i = 0; i < 26; i++) { const q = crown[i % crown.length]!, a = 0.4 + dice(i, 1) * 2.4, x = q.at[0] + Math.cos(a) * q.r * 0.98, z = q.at[2] + Math.sin(a) * q.r * 0.98, y = q.at[1] - q.r * (0.15 + 0.45 * dice(i, 2)); still.add(cord([[x, y + 0.3, z], [x, y + 0.08, z]], 0.007, '#4d6b3f'), ball(0.085, i % 3 ? '#efb73e' : '#d9b648', { at: [x, y, z], size: [0.85, 1.2, 0.85], rough: 0.45 })); }
  s.add(bake(still));

  // What moves.
  const cloths = ['#7fb4d6', '#d9a53f', '#a6d8b9', '#f0e6d2'].map((colour, i) => { const g = new T.PlaneGeometry(0.42, 0.6 + (i % 2) * 0.2, 8, 8); g.translate(0, -0.3 - (i % 2) * 0.1, 0); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: colour, side: T.DoubleSide, roughness: 0.9 })); m.castShadow = m.receiveShadow = true; m.position.set(-4.3 + i * 0.47, 1.73, -0.27 - i * 0.05); s.add(m); return { m, base: g.attributes.position!.clone() }; });
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.03, 10, 8), new T.MeshStandardMaterial({ color: '#ffdf94', emissive: '#ffcf70', emissiveIntensity: 2.4 }), 28), o = new T.Object3D(); for (let i = 0; i < 28; i++) { o.position.set(-3 + i * 0.222, 2.02 - 0.09 * Math.abs(Math.sin(i * 0.52)), 1.16); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix); } s.add(bulbs);
  const fire = [0, 1, 2, 3].map((i) => { const f = solid(new T.SphereGeometry(1, 14, 10), i % 2 ? '#ffc04a' : '#ff8a2a', { at: [-1.62 + i * 0.045, 0.17, 2.2], glow: 1.5 }); s.add(f); return f; }), heat = new T.PointLight('#ffb060', 0.9, 2.6, 1.6); heat.position.set(-1.55, 0.35, 2.6); s.add(heat);
  const smokeMat = Array.from({ length: 14 }, () => new T.SpriteMaterial({ color: '#fff3dc', transparent: true, depthWrite: false, map: puff() })), smoke = smokeMat.map((m) => { const q = new T.Sprite(m); s.add(q); return q; });
  const motes = new T.InstancedMesh(new T.SphereGeometry(0.008, 6, 4), new T.MeshBasicMaterial({ color: '#ffe9b8' }), 90); s.add(motes);
  const hens = [0, 1, 2].map((i) => { const k = i ? 0.55 : 1, colour = i ? '#f2d47c' : '#f3ece0', head = group({ at: [0, 0.27, 0.14], live: true }, ball(0.062, colour), solid(new T.ConeGeometry(0.02, 0.06, 8), '#e0a33a', { at: [0, -0.005, 0.075], turn: [Math.PI / 2, 0, 0] }), ball(0.026, '#c4443c', { at: [0, 0.06, 0.01], size: [0.4, 1, 1.2] }), ball(0.009, '#1b1210', { at: [0.05, 0.012, 0.03] }), ball(0.009, '#1b1210', { at: [-0.05, 0.012, 0.03] })), g = group({ at: [[-0.5, 0, 3.3], [-0.15, 0, 3.55], [-0.75, 0, 3.65]][i] as V3, turn: [0, [0.9, -0.7, 1.7][i]!, 0], size: k }, ball(0.15, colour, { at: [0, 0.17, 0], size: [0.85, 0.85, 1.15] }), ball(0.08, colour, { at: [0, 0.25, -0.14], size: [0.5, 1.2, 0.9] }), pipe(0.008, 0.008, 0.1, '#e0a33a', { at: [0.05, 0.03, 0] }), pipe(0.008, 0.008, 0.1, '#e0a33a', { at: [-0.05, 0.03, 0] }), head); s.add(g); return { g, head }; });

  const papa = new Person(FAMILY.papa), maa = new Person(FAMILY.maa), nani = new Person(FAMILY.nani), son = new Person(FAMILY.kabir); s.add(papa.root, maa.root, nani.root, son.root);
  papa.hand(1).add(pipe(0.032, 0.026, 0.075, '#c9d2d4', { at: [0, 0.035, 0.045], metal: 0.7, rough: 0.25 }), pipe(0.028, 0.028, 0.004, '#8a5a35', { at: [0, 0.07, 0.045] }));
  maa.hand(1).add(cord([[0, 0.02, 0.03], [0.03, -0.1, 0.16], [0.05, -0.19, 0.24]], 0.012, '#7d563b'));
  const photo = group({ live: true, at: [0.16, 0.08, 0.05], turn: [-0.5, 0, 0] }, block(0.34, 0.27, 0.022, '#7d563b'), block(0.29, 0.22, 0.01, '#f4ecd8', { at: [0, 0, 0.012] }, 0.003)); const print = new T.Mesh(new T.PlaneGeometry(0.27, 0.2), new T.MeshStandardMaterial({ roughness: 0.6 })); print.position.z = 0.019; photo.add(print); nani.hand(0).add(photo);
  const cell = phone(); cell.position.set(0, 0.07, 0.04); cell.rotation.set(-0.35, 0, 0); nani.hand(1).add(cell); homeProps.photo = photo; homeProps.cell = cell;

  w.update = (t) => {
    if (homeState.frame && !(print.material as T.MeshStandardMaterial).map) { (print.material as T.MeshStandardMaterial).map = homeState.frame; (print.material as T.MeshStandardMaterial).needsUpdate = true; }
    cloths.forEach(({ m, base }, i) => { const q = m.geometry.attributes.position!; for (let k = 0; k < q.count; k++) { const y = base.getY(k); q.setZ(k, y * 0.35 * Math.sin(t * 2.1 + i * 0.8 + y * 3 + base.getX(k) * 4)); } q.needsUpdate = true; m.geometry.computeVertexNormals(); });
    fire.forEach((f, i) => { const h = 0.09 + 0.06 * Math.abs(Math.sin(t * 9 + i * 2.1) * Math.cos(t * 5.3 + i)); f.scale.set(0.035, h, 0.035); f.position.y = 0.08 + h; }); heat.intensity = 0.9 + 0.3 * Math.sin(t * 13) * Math.sin(t * 7.1);
    smoke.forEach((q, i) => { const u = (t * 0.34 + i / smoke.length) % 1; q.position.set(-1.55 + Math.sin(u * 5 + i) * 0.13 * u + u * 0.25, 0.68 + u * 1.5, 2.1); q.scale.setScalar(0.12 + u * 0.62); smokeMat[i]!.opacity = 0.2 * Math.sin(Math.min(1, u * 1.15) * Math.PI); smokeMat[i]!.rotation = i + u; });
    for (let i = 0; i < 90; i++) { o.position.set(-4 + ((dice(i, 1) * 8 + t * 0.12) % 8), 0.2 + ((dice(i, 2) * 3 + t * 0.09 * (1 + dice(i, 4))) % 3), dice(i, 3) * 4.6 + Math.sin(t * 0.8 + i) * 0.2); o.scale.setScalar(0.5 + dice(i, 5)); o.updateMatrix(); motes.setMatrixAt(i, o.matrix); } motes.instanceMatrix.needsUpdate = true;
    hens.forEach(({ g, head }, i) => { const u = (t * (0.9 + i * 0.13) + i * 0.4) % 2, peck = u < 0.9 ? Math.abs(Math.sin((u / 0.9) * Math.PI * 2)) : 0; head.position.y = mix(0.27, 0.07, peck); head.position.z = mix(0.14, 0.23, peck); head.rotation.x = peck * 0.9; g.rotation.x = peck * 0.16; });
    const g4 = homeState.group; son.root.visible = g4; basil.visible = !g4 && homeState.basil; if (g4) photo.visible = cell.visible = false; const near = homeState.close && !g4;
    // For the family photo everyone sits together on the veranda.
    const sit = (p: Person, at: V3, turn: number) => { p.root.position.set(...at); p.root.rotation.y = turn; };
    sit(papa, g4 ? [-0.5, 0.48, 0.86] : near ? [0.76, 0.48, 0.84] : [1.5, 0.48, 2.08], g4 ? 0.16 : near ? -0.22 : -0.28); sit(maa, g4 ? [0.68, 0.48, 0.86] : near ? [-0.52, 0.48, 0.84] : [-2.16, 0.46, 1.98], g4 ? -0.1 : near ? 0.24 : 0.72); sit(nani, g4 ? [0.1, 0.48, 0.9] : [0.12, 0.48, 0.86], 0.05); sit(son, [1.26, 0.48, 0.86], -0.22); son.pose(t, { smile: 1, yaw: -0.15, tip: 0.1 }, 4);
    papa.pose(t, homeState.papa, 1); maa.pose(t, homeState.maa, 2); nani.pose(t, homeState.nani, 3);
  };
  return Object.assign(w, { papa, maa, nani });
}
export const homeProps: { photo?: T.Object3D; cell?: T.Object3D } = {};
let soft: T.Texture | null = null;
export function puff() { if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, l = g.createRadialGradient(64, 64, 0, 64, 64, 64); l.addColorStop(0, '#fff'); l.addColorStop(0.5, '#ffffff66'); l.addColorStop(1, '#fff0'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); return (soft = new T.CanvasTexture(c)); }
