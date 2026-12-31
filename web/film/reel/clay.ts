/** The material the reel's small worlds are made of: simple solids, soft moulded shapes, and people who can sit, look around and smile. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cone, cut, ellipsoid, join, surface, type Sdf, type V3 } from '../../scripts/crowd/sdf.ts';

export type { V3 };
export interface Look { rough?: number; metal?: number; glow?: number; at?: V3; turn?: V3; size?: V3 | number; live?: boolean; clear?: number }
const mats = new Map<string, T.Material>();
export function mat(colour: string, { rough = 0.75, metal = 0, glow = 0, clear = 1 }: Look = {}) {
  const key = [colour, rough, metal, glow, clear].join();
  let m = mats.get(key);
  if (!m) mats.set(key, m = new T.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, emissive: glow ? colour : '#000', emissiveIntensity: glow, transparent: clear < 1, opacity: clear, vertexColors: colour === '#ffffff' && rough === 0.76 }));
  return m;
}
/** Vertex colours: painted shapes all share this one. */
const painted = () => mat('#ffffff', { rough: 0.76 });
export function place<O extends T.Object3D>(o: O, { at, turn, size, live }: Look = {}): O {
  if (at) o.position.set(...at); if (turn) o.rotation.set(...turn);
  if (size !== undefined) typeof size === 'number' ? o.scale.setScalar(size) : o.scale.set(...size);
  if (live) o.userData.live = true;
  return o;
}
export function solid(geo: T.BufferGeometry, colour: string, look: Look = {}) {
  const m = new T.Mesh(geo, mat(colour, look)); m.castShadow = m.receiveShadow = !look.glow; return place(m, look);
}
const cache = new Map<string, T.BufferGeometry>();
const kept = (key: string, make: () => T.BufferGeometry) => { let g = cache.get(key); if (!g) cache.set(key, g = make()); return g; };
export const block = (w: number, h: number, d: number, colour: string, look?: Look, r = 0.03) => solid(kept(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))), colour, look);
export const ball = (r: number, colour: string, look?: Look) => solid(kept(`s${r}`, () => new T.SphereGeometry(r, 28, 20)), colour, look);
export const pipe = (r0: number, r1: number, h: number, colour: string, look?: Look, n = 28) => solid(kept(`c${r0},${r1},${h},${n}`, () => new T.CylinderGeometry(r0, r1, h, n)), colour, look);
export const lathe = (pts: [number, number][], colour: string, look?: Look) => solid(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 40), colour, look);
export const cord = (pts: V3[], r: number, colour: string, look?: Look) => solid(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 40, r, 8), colour, look);
export const group = (look: Look, ...parts: T.Object3D[]) => { const g = new T.Group(); g.add(...parts); return place(g, look); };

/** Something moulded from soft shapes. `paint` gives the colour at a place. */
export function mould(f: Sdf, lo: V3, hi: V3, h: number, paint: string | ((x: number, y: number, z: number) => string), look: Look = {}) {
  const m = surface(f, lo, hi, h), geo = new T.BufferGeometry(), pos = m.pos.flat(), nor = m.nor.flat(), idx: number[] = [];
  const v = (i: number) => new T.Vector3(...m.pos[i]!);
  for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [m.idx[i]!, m.idx[i + 1]!, m.idx[i + 2]!], A = v(a), n = v(b).sub(A).cross(v(c).sub(A)).dot(new T.Vector3(...m.nor[a]!));
    if (n < 0) idx.push(a, c, b); else idx.push(a, b, c);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  if (typeof paint === 'string') return solid(geo, paint, look);
  const c = new T.Color(); geo.setAttribute('color', new T.Float32BufferAttribute(m.pos.flatMap((p) => { c.set(paint(...p)); return [c.r, c.g, c.b]; }), 3));
  const mesh = new T.Mesh(geo, painted()); mesh.castShadow = mesh.receiveShadow = true; return place(mesh, look);
}
/** Joins everything that never moves, so that drawing it is quick. Things marked `live` stay on their own. */
export function bake(root: T.Object3D) {
  root.updateMatrixWorld(true);
  const sets = new Map<T.Material, { geo: T.BufferGeometry[]; casts: boolean }>(), gone: T.Mesh[] = [], back = root.matrixWorld.clone().invert();
  const walk = (o: T.Object3D) => {
    if (o.userData.live) return;
    if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh)) {
      const m = o.material as T.Material, geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as T.BufferGeometry;
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && m === painted())) geo.deleteAttribute(k);
      geo.applyMatrix4(back.clone().multiply(o.matrixWorld));
      const s = sets.get(m) ?? { geo: [], casts: o.castShadow }; s.geo.push(geo); sets.set(m, s); gone.push(o);
    }
    o.children.forEach(walk);
  };
  walk(root); gone.forEach((o) => { if (!o.children.length) o.removeFromParent(); else o.visible = false; });
  for (const [m, s] of sets) { const mesh = new T.Mesh(mergeGeometries(s.geo), m); mesh.castShadow = mesh.receiveShadow = s.casts; mesh.userData.live = true; root.add(mesh); }
  return root;
}

/* ---------- people ---------- */
/** Two pieces from a to b by way of a bent joint. */
class Limb {
  top: T.Mesh; low: T.Mesh; joint: T.Mesh; end: T.Object3D;
  l1: number; l2: number; cap: T.Mesh;
  constructor(parent: T.Object3D, r: number, upper: string, lower: string, end: T.Object3D, l1: number, l2: number) {
    this.l1 = l1; this.l2 = l2;
    const live = { live: true, rough: 0.76 };
    this.top = pipe(r * 1.02, r * 1.18, 1, upper, live); this.low = pipe(r * 0.78, r, 1, lower, live); this.joint = ball(r * 1.03, upper === lower ? upper : lower, live); this.end = end; end.userData.live = true;
    parent.add(this.top, this.low, this.joint, end);
    parent.add(this.cap = ball(r * 1.18, upper, live));
  }
  set(a: T.Vector3, b: T.Vector3, pole: T.Vector3) {
    const d = b.clone().sub(a), full = this.l1 + this.l2, far = Math.min(d.length(), full * 0.999), dir = d.normalize(), x = (this.l1 ** 2 - this.l2 ** 2 + far ** 2) / (2 * far), h = Math.sqrt(Math.max(0, this.l1 ** 2 - x * x));
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), k = a.clone().addScaledVector(dir, x).addScaledVector(side, h), e = a.clone().addScaledVector(dir, far);
    const lay = (m: T.Mesh, p: T.Vector3, q: T.Vector3) => { const v = q.clone().sub(p); m.position.copy(p).addScaledVector(v, 0.5); m.scale.set(1, v.length(), 1); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); };
    lay(this.top, k, a); lay(this.low, e, k); this.joint.position.copy(k); this.cap.position.copy(a); this.end.position.copy(e);
  }
}
export interface Who { skin: string; hair: string; top: string; trim: string; low?: string; sleeve?: string; kind: 'man' | 'son' | 'maa' | 'nani' }
export interface Pose { yaw?: number; nod?: number; tip?: number; smile?: number; left?: V3; right?: V3; lean?: number; talk?: number }
const H = 0.0085;
export class Person {
  root = new T.Group(); body = new T.Group(); head = new T.Group(); private eyes: T.Mesh[] = []; private mouth: T.Mesh; private arms: Limb[]; private open: T.Mesh; private lips = new Map<number, T.BufferGeometry>();
  who: Who;
  constructor(who: Who) {
    this.who = who; const { skin, hair, top, trim, kind } = who, woman = kind === 'maa' || kind === 'nani';
    this.root.add(this.body); this.body.add(this.head); this.root.userData.live = true;
    const torso = join(0.09, cone([0, 0.1, 0], [0, 0.36, 0], woman ? 0.17 : 0.165, 0.14), cone([-0.12, 0.44, 0], [0.12, 0.44, 0], 0.072), cone([0, 0.42, 0], [0, 0.56, 0.01], 0.055));
    if (woman) {
      // A sari: one soft shape from the shoulders to the feet, with a border that crosses the chest.
      const f = join(0.12, torso, ellipsoid(0, 0.05, 0.06, 0.23, 0.15, 0.22), cone([-0.09, 0.06, 0.14], [-0.12, 0.04, 0.36], 0.1), cone([0.09, 0.06, 0.14], [0.12, 0.04, 0.36], 0.1), cone([-0.1, -0.02, 0.36], [-0.1, -0.33, 0.34], 0.1, 0.13), cone([0.1, -0.02, 0.36], [0.1, -0.33, 0.34], 0.1, 0.13));
      const folds: Sdf = (x, y, z) => f(x, y, z) + 0.006 * Math.sin((x * 1.4 + y * 0.9) * 62) * Math.min(1, Math.max(0, (0.42 - y) * 4));
      this.body.add(mould(folds, [-0.4, -0.48, -0.28], [0.4, 0.62, 0.56], H, (x, y, z) => {
        const sash = y + x * 1.15 - 0.33; if (y > 0.515) return skin;
        if (y < -0.36 && z > 0) return trim; if (y > 0.16 && Math.abs(sash) < 0.022) return trim; return y > 0.16 && sash > 0 && z > -0.02 && x > -0.2 ? (who.sleeve ?? trim) : top;
      }));
    } else {
      const lap = join(0.07, torso, cone([-0.085, 0.07, 0.02], [-0.11, 0.075, 0.33], 0.098, 0.088), cone([0.085, 0.07, 0.02], [0.11, 0.075, 0.33], 0.098, 0.088));
      this.body.add(mould(lap, [-0.36, -0.12, -0.26], [0.36, 0.62, 0.5], H, (x, y, z) => {
        if (y > 0.525) return skin; if (kind === 'man' && z > 0.1 && Math.abs(x) < 0.012 && y > 0.3) return trim; if (y > 0.485) return trim;
        return kind === 'son' && (y < 0.15 || z > 0.17) ? who.low! : top;
      }));
      for (const s of [-1, 1]) this.body.add(mould(cone([s * 0.11, 0.05, 0.36], [s * 0.115, -0.33, 0.37], 0.078, 0.07), [s * 0.115 - 0.12, -0.45, 0.24], [s * 0.115 + 0.12, 0.16, 0.5], 0.016, who.low!));
    }
    for (const s of [-1, 1]) this.body.add(ball(0.066, skin, { at: [s * 0.115, -0.42, 0.44], size: [0.82, 0.6, 1.55] }), block(0.13, 0.03, 0.25, '#5a3b2a', { at: [s * 0.115, -0.465, 0.44] }, 0.014));

    // The head: skull, cheeks, nose and ears in one piece.
    const face = join(0.05, ellipsoid(0, 0.02, 0, 0.192, 0.2, 0.185), ellipsoid(0, -0.075, 0.03, 0.148, 0.125, 0.145)), nose = join(0.03, face, ellipsoid(0, -0.035, 0.192, 0.022, 0.026, 0.022), ellipsoid(-0.192, -0.02, -0.005, 0.022, 0.042, 0.03), ellipsoid(0.192, -0.02, -0.005, 0.022, 0.042, 0.03));
    const blush = new T.Color('#c4534a'), base = new T.Color(skin), hex = (x: number, y: number, z: number) => { const d = Math.min(Math.hypot(x - 0.1, y + 0.07), Math.hypot(x + 0.1, y + 0.07)); return z > 0.05 ? `#${base.clone().lerp(blush, 0.17 * Math.max(0, 1 - d / 0.06)).getHexString()}` : skin; };
    this.head.add(mould(nose, [-0.25, -0.24, -0.23], [0.25, 0.25, 0.25], H, hex));
    const wave: Sdf = (x, y, z) => 0.007 * Math.sin(x * 58 + Math.sin(z * 30) * 1.6 + y * 14);
    const shell = ellipsoid(0, 0.035, -0.02, 0.215, 0.214, 0.208);
    if (woman) {
      const f = join(0.05, cut(0.03, shell, ellipsoid(0, -0.105, 0.2, 0.196, 0.218, 0.2)), ellipsoid(0, -0.06, -0.2, 0.085, 0.085, 0.07));
      this.head.add(mould((x, y, z) => f(x, y, z) + 0.6 * wave(x, y, z) + 0.016 * Math.exp(-((x / 0.012) ** 2)) * (z > 0 || y > 0.15 ? 1 : 0), [-0.27, -0.24, -0.32], [0.27, 0.3, 0.25], H, hair));
      this.head.add(ball(0.0125, '#a12a35', { at: [0, 0.062, 0.187], size: [1, 1, 0.5] })); // bindi
      for (const s of [-1, 1]) this.head.add(ball(0.015, '#f0c76a', { at: [s * 0.2, -0.075, 0.01], metal: 0.7, rough: 0.3 }));
    } else {
      const f = join(0.04, cut(0.025, shell, ellipsoid(0, -0.1, 0.16, 0.215, 0.2, 0.2)), ...(kind === 'son' ? [ellipsoid(-0.06, 0.2, 0.1, 0.1, 0.055, 0.09), ellipsoid(0.07, 0.205, 0.07, 0.1, 0.055, 0.1), ellipsoid(0, 0.215, -0.02, 0.15, 0.06, 0.14)] : [ellipsoid(0.04, 0.165, 0.08, 0.13, 0.05, 0.09)]));
      const low = cut(0.03, f, ellipsoid(0, -0.22, 0, 0.3, 0.12, 0.3)); this.head.add(mould((x, y, z) => low(x, y, z) + wave(x, y, z), [-0.27, -0.24, -0.27], [0.27, 0.33, 0.27], H, hair));
      if (kind === 'man') for (const s of [-1, 1]) this.head.add(solid(new T.CapsuleGeometry(0.0155, 0.052, 6, 12), hair, { at: [s * 0.034, -0.077, 0.18], turn: [0, 0, Math.PI / 2 + s * 0.3] }));
    }
    if (kind === 'nani') {
      // The end of the sari lies over her hair.
      const veil = cut(0.03, join(0.1, ellipsoid(0, 0.05, -0.045, 0.245, 0.24, 0.232), cone([0, -0.06, -0.09], [0, -0.3, -0.06], 0.2, 0.215)), ellipsoid(0, -0.11, 0.2, 0.202, 0.268, 0.225));
      this.head.add(mould((x, y, z) => veil(x, y, z) + 0.004 * Math.sin((y + z) * 60), [-0.3, -0.55, -0.34], [0.3, 0.32, 0.24], H, (x, y, z) => { const d = ellipsoid(0, -0.11, 0.2, 0.202, 0.268, 0.225)(x, y, z); return d < 0.03 ? trim : top; }));
      for (const s of [-1, 1]) this.head.add(solid(new T.TorusGeometry(0.047, 0.005, 8, 32), '#4a3524', { at: [s * 0.073, -0.004, 0.2], metal: 0.3, rough: 0.4 }));
      this.head.add(pipe(0.004, 0.004, 0.05, '#4a3524', { at: [0, 0.004, 0.207], turn: [0, 0, Math.PI / 2] }));
    }
    for (const s of [-1, 1]) {
      const eye = ball(0.0215, '#1b1210', { at: [s * 0.073, 0, 0.172], size: [0.85, 1.15, 0.6], rough: 0.12, live: true }); this.eyes.push(eye); this.head.add(eye);
      const brow = solid(new T.CapsuleGeometry(0.0085, 0.044, 6, 10), kind === 'nani' ? '#9aa3a6' : hair, { at: [s * 0.075, 0.058, 0.181], turn: [0, s * 0.3, Math.PI / 2 - s * 0.16] }); this.head.add(brow);
    }
    this.mouth = solid(this.lip(0.5), '#6d2622', { live: true, rough: 0.5 }); this.open = ball(0.026, '#571b19', { live: true, at: [0, -0.107, 0.166], size: [1, 0.1, 0.4], rough: 0.6 }); this.head.add(this.mouth, this.open);

    const hand = () => group({}, ball(0.047, skin, { size: [0.85, 1.05, 0.72] }), ball(0.017, skin, { at: [0.03, 0.018, 0.026], size: [1, 1.7, 1] }));
    const sleeve = woman ? (who.sleeve ?? trim) : top;
    this.arms = [-1, 1].map(() => new Limb(this.body, 0.044, sleeve, kind === 'man' ? top : skin, hand(), 0.24, 0.23));
    if (woman) this.arms.forEach((a, i) => { for (const k of [0, 1]) a.end.add(solid(new T.TorusGeometry(0.041, 0.006, 8, 28), k ? '#f0c76a' : trim, { at: [i ? -0.012 : 0.012, -0.044 - k * 0.016, -0.012], turn: [Math.PI / 2, 0, 0], metal: 0.4, rough: 0.35 })); });
    this.head.userData.live = true; bake(this.head); this.head.position.set(0, 0.735, 0.02);
    this.pose(0, {});
  }
  private lip(smile: number) {
    const n = Math.round(smile * 12); let g = this.lips.get(n);
    if (!g) { const s = n / 12, w = 0.03 + 0.026 * s; this.lips.set(n, g = new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return new T.Vector3(u * w, -0.107 + (u * u - 0.4) * 0.036 * (s * 1.35 - 0.28), 0.1835 - u * u * w * 0.42 - 0.004); })), 24, 0.0062, 8)); }
    return g;
  }
  hand(side: 0 | 1) { return this.arms[side]!.end; }
  /** seed keeps two people from blinking together. */
  pose(t: number, { yaw = 0, nod = 0, tip = 0, smile = 0.5, left = [-0.17, 0.12, 0.26], right = [0.17, 0.12, 0.26], lean = 0, talk = 0 }: Pose, seed = this.who.kind.length) {
    const breath = Math.sin(t * 1.9 + seed), blink = ((t * 0.31 + seed * 0.37) % 1) * 3.2;
    this.body.rotation.x = lean; this.body.scale.set(1, 1 + breath * 0.004, 1 + breath * 0.008);
    this.head.rotation.set(nod + breath * 0.008, yaw, tip + Math.sin(t * 1.1 + seed) * 0.014, 'YXZ');
    const shut = blink < 0.14 ? Math.max(0.08, Math.abs(blink / 0.07 - 1)) : 1; this.eyes.forEach((e) => { e.scale.y = 1.15 * shut * (1 - Math.max(0, smile - 0.75) * 0.9); });
    this.mouth.geometry = this.lip(smile); const wide = talk * Math.abs(Math.sin(t * 11) * Math.cos(t * 4.3 + seed)); this.open.visible = wide > 0.05; this.open.scale.set(1, 0.15 + wide * 0.75, 0.45);
    [left, right].forEach((p, i) => { const s = i ? 1 : -1; this.arms[i]!.set(new T.Vector3(s * 0.178, 0.43, 0), new T.Vector3(...p), new T.Vector3(s * 0.75, -0.8, -0.35)); });
  }
}
export const FAMILY: Record<'papa' | 'kabir' | 'maa' | 'nani', Who> = {
  papa: { kind: 'man', skin: '#b98362', hair: '#59595a', top: '#e6e2d3', trim: '#b9b49f', low: '#dcd7c6' },
  kabir: { kind: 'son', skin: '#c08a66', hair: '#1a1311', top: '#4f8d70', trim: '#3a6e56', low: '#2d4258' },
  maa: { kind: 'maa', skin: '#bd8664', hair: '#1d1412', top: '#d9a53f', trim: '#1f5a42', sleeve: '#2f6b4f' },
  nani: { kind: 'nani', skin: '#ba8464', hair: '#c3c9ca', top: '#8fc3a6', trim: '#f0e6c8', sleeve: '#3f7a63' },
};
