/** From the village to the city at night: hills, a train, lanterns, and one postcard on its way. */
import * as T from 'three';
import { bake, ball, block, cord, group, mat, pipe, solid, type V3 } from './clay.ts';
import { dice, mix } from '../kit.ts';
import { noise } from '../../scripts/crowd/sdf.ts';
import { world, type World } from './engine.ts';
import { dome, puff } from './home.ts';

/** A card with a front and a back, which bends in the wind. */
export class Card {
  root = new T.Group(); private geo: T.PlaneGeometry; private base: T.BufferAttribute; front: T.MeshStandardMaterial; back: T.MeshStandardMaterial;
  constructor(w: number, h: number, front: T.Texture, back: T.Texture, glow = 0.25, white = '#fff') {
    this.geo = new T.PlaneGeometry(w, h, 24, 16); this.base = this.geo.attributes.position!.clone() as T.BufferAttribute;
    const m = (map: T.Texture, side: T.Side) => new T.MeshStandardMaterial({ map, color: white, roughness: 0.55, side, emissive: '#fff', emissiveMap: map, emissiveIntensity: glow, alphaTest: 0.5 });
    this.front = m(front, T.FrontSide); const other = this.geo.clone(); other.attributes.position = this.geo.attributes.position!; const uv = other.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); this.back = m(back, T.BackSide);
    for (const [g, k] of [[this.geo, this.front], [other, this.back]] as const) { const mesh = new T.Mesh(g, k); mesh.castShadow = mesh.receiveShadow = true; this.root.add(mesh); }
    this.root.userData.live = true;
  }
  bend(t: number, much: number) { const p = this.geo.attributes.position!; for (let i = 0; i < p.count; i++) { const x = this.base.getX(i), y = this.base.getY(i); p.setZ(i, much * (0.16 * Math.sin(x * 2.4 + t * 5.5) + 0.07 * Math.sin(y * 3 + t * 4.1) - 0.12 * x * x)); } p.needsUpdate = true; this.geo.computeVertexNormals(); }
}
const ground = (x: number, z: number) => 3.2 * (noise(x * 0.07 + 9, 3, z * 0.07) - 0.5) + 1.1 * (noise(x * 0.2, 1, z * 0.2) - 0.5) - 2.3 + 0.006 * Math.max(0, Math.abs(x) - 5) ** 2;
export const path = (u: number): V3 => [Math.sin(u * 5.2) * 0.9 * (1 - u * 0.4), 1 + Math.sin(u * 3.1) * 1.3 + Math.sin(u * 9) * 0.12, 1.5 - u * 58];

export function flight(front: T.Texture, back: T.Texture): World & { card: Card } {
  const w = world(['#54789a', '#13233a'], '#bcd6f2', 2.7, [-8, 11, 5], 1.2, 1.7, [0, 0, 0], 12, 0.2), s = w.scene, still = new T.Group(); s.fog = new T.Fog('#24405c', 14, 74);
  s.add(dome('#5d86a0', '#2b4a68', '#0a1422'));
  const g = new T.PlaneGeometry(90, 110, 220, 260); g.rotateX(-Math.PI / 2); g.translate(0, 0, -38); const p = g.attributes.position!, c: number[] = [], a = new T.Color(), green = new T.Color('#3f7a5c'), deep = new T.Color('#26506a'), track = (z: number) => 3.4 + Math.sin(z * 0.09) * 1.2;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = Math.min(1, Math.max(0, (Math.abs(x - track(z)) - 0.5) / 1.6)); p.setY(i, mix(-2.35, ground(x, z), k)); const field = Math.sin(x * 1.1 + Math.floor(z / 5) * 2) > 0.2 ? 0.14 : 0; a.copy(green).lerp(deep, Math.min(1, Math.max(0, -z / 60)) * 0.7 + field).multiplyScalar(0.75 + 0.5 * noise(x * 0.6, 5, z * 0.6)); c.push(a.r, a.g, a.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const land = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); land.receiveShadow = true; land.userData.live = true; s.add(land);
  // Small houses with a light, trees, and the city at the end of the land.
  for (let i = 0; i < 46; i++) { const z = 1 - i * 1.15, x = (i % 2 ? -1 : 1) * (2.6 + dice(i, 1) * 9), y = ground(x, z) - 0.05; if (Math.abs(x - track(z)) < 1.4) continue;
    if (i % 3 === 0) still.add(group({ at: [x, y, z], turn: [0, dice(i, 2) * 3, 0], size: 0.55 }, block(1.3, 0.75, 0.95, '#d8c9a4', { at: [0, 0.37, 0] }), block(1.5, 0.05, 0.75, '#94573f', { at: [0, 0.92, 0.33], turn: [0.62, 0, 0] }), block(1.5, 0.05, 0.75, '#94573f', { at: [0, 0.92, -0.33], turn: [-0.62, 0, 0] }), block(0.24, 0.3, 1, '#ffd98a', { at: [0.3, 0.42, 0], glow: 1.7 }), block(1.32, 0.24, 0.24, '#ffd98a', { at: [0, 0.42, 0.1], glow: 1.5 })));
    else for (let k = 0; k < 3; k++) { const q = 0.3 + 0.25 * dice(i, k); still.add(ball(1, ['#2f6b52', '#3a7a5a', '#2a5d55'][k]!, { at: [x + k * 0.5, y + q * 1.1, z + dice(k, i) * 0.8], size: [q, q * 1.15, q] }), pipe(0.04, 0.05, 0.5, '#4a3a2e', { at: [x + k * 0.5, y + 0.1, z + dice(k, i) * 0.8] }, 6)); } }
  for (let i = 0; i < 46; i++) { const h = 3.5 + dice(i, 3) * 9 * (1 - Math.abs(i - 23) / 30), x = -27 + i * 1.2, z = -62 - dice(i, 4) * 10; still.add(block(1.5 + dice(i, 5), h, 1.5, ['#2f4f6c', '#284660', '#375b78'][i % 3]!, { at: [x, h / 2 - 3, z] }, 0.02)); for (let k = 0; k < h * 2.4; k++) still.add(solid(PANE, '', { at: [x + (dice(k, i) - 0.5) * 1.2, dice(k, i + 7) * (h - 1) - 2.4, z + 0.79] })); }
  still.traverse((o) => { if (o instanceof T.Mesh && o.geometry === PANE) o.material = mat('#ffdf94', { glow: 1.6 }); });
  for (let i = 0; i < 80; i++) { const z = 3 - i * 0.8; still.add(block(0.7, 0.04, 0.12, '#5b4a3c', { at: [track(z), -2.32, z] })); } for (const d of [-0.2, 0.2]) still.add(cord(Array.from({ length: 40 }, (_, i): V3 => [track(3 - i * 1.6) + d, -2.27, 3 - i * 1.6]), 0.02, '#aab8c2', { metal: 0.6, rough: 0.3 }));
  s.add(bake(still));
  const train = Array.from({ length: 9 }, (_, i) => { const q = group({ live: true }, block(0.5, 0.5, 1.45, i ? '#3f8a69' : '#d9a53f', {}, 0.08), block(0.515, 0.16, 1.2, '#ffe2a0', { at: [0, 0.07, 0], glow: 1.7 }), block(0.46, 0.05, 1.4, '#e6e2d3', { at: [0, 0.26, 0] })); s.add(q); return q; });
  const lamps = Array.from({ length: 34 }, (_, i) => { const q = group({ live: true, size: 0.5 + dice(i, 2) * 0.6 }, pipe(0.13, 0.095, 0.28, '#ffd27a', { glow: 1.9 }), pipe(0.1, 0.1, 0.02, '#a9713a', { at: [0, -0.15, 0] })); s.add(q); return q; });
  const stars = new T.InstancedMesh(new T.SphereGeometry(0.17, 6, 4), new T.MeshBasicMaterial({ color: '#dcebf5', fog: false }), 260), o = new T.Object3D(); for (let i = 0; i < 260; i++) { const b = dice(i, 1) * 3.1, h = 0.12 + dice(i, 2) * 0.9; o.position.set(Math.cos(b) * Math.cos(h) * 150, Math.sin(h) * 150, -Math.sin(b) * Math.cos(h) * 150); o.scale.setScalar(0.5 + dice(i, 3) * 1.4); o.updateMatrix(); stars.setMatrixAt(i, o.matrix); } stars.frustumCulled = false; s.add(stars);
  const trail = Array.from({ length: 70 }, (_, i) => { const q = new T.Sprite(new T.SpriteMaterial({ map: puff(), color: i % 3 ? '#ffd98a' : '#a6d8b9', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.add(q); return q; });
  const card = new Card(1.5, 1, front, back, 0.12); s.add(card.root); const shine = new T.PointLight('#ffd98a', 2.2, 7, 1.4); s.add(shine);
  w.update = (t) => {
    const u = flightAt(t), at = path(u), next = path(u + 0.012), side = next[0] - at[0], close = Math.min(1, Math.max(0, (t - 10.75) / 0.55)) ** 2;
    card.root.position.set(...at); card.root.rotation.set(-0.5 + 0.5 * close, 0.35 * Math.sin(t * 2.3) * (1 - close), -side * 1.1 + 0.12 * Math.sin(t * 3)); card.bend(t, 1 - close * 0.7); shine.position.set(at[0], at[1] - 0.9, at[2] - 0.5);
    w.middle = [at[0], -0.5, at[2] - 4]; w.key.target.position.set(...w.middle); w.dome.target.position.set(...w.middle); w.key.target.updateMatrixWorld(); w.dome.target.updateMatrixWorld();
    train.forEach((q, i) => { const z = -9 - (t - 9) * 21 + i * 1.55; q.position.set(track(z), -1.95, z); q.rotation.y = Math.atan2(track(z - 0.4) - track(z), -0.4) + Math.PI; });
    lamps.forEach((q, i) => { q.position.set((dice(i, 3) - 0.5) * 15 + Math.sin(t + i) * 0.2, 1.2 + dice(i, 4) * 6 + ((t * 0.25) % 5), -2 - i * 1.75); });
    trail.forEach((q, i) => { const b = u - i * 0.0021 - 0.004, v = path(Math.max(-0.02, b)); q.position.set(v[0] + (dice(i, 1) - 0.5) * 0.5 + Math.sin(i + t * 2) * 0.05, v[1] + (dice(i, 2) - 0.5) * 0.32, v[2]); q.scale.setScalar(0.11 * (1 - i / 70) * (0.5 + dice(i, 5))); q.material.opacity = (1 - i / 70) * (1 - close); });
  };
  return Object.assign(w, { card });
}
const PANE = new T.BoxGeometry(0.13, 0.19, 0.03);
/** How far the card has come, 0 to 1. */
export const flightAt = (t: number) => { const x = Math.min(1, Math.max(0, (t - 8.9) / 2.5)); return 0.02 + 0.93 * (x * 0.62 + 0.38 * x * x); };
