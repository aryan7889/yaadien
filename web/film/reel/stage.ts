/** A dark stage with a polished floor: the app on phones, the logo, and the end. */
import * as T from 'three';
import { bake, ball, block, FAMILY, group, pipe, Person, solid, type V3 } from './clay.ts';
import { clamp, dice, mix, out, seg, spring } from '../kit.ts';
import { world, type World } from './engine.ts';
import { dome, puff } from './home.ts';
import { Card } from './flight.ts';
import { PHONE } from './screens.ts';

export const PH = 2.1, PW = (PH * PHONE.width) / PHONE.height, BX = 4.2;
const outline = (w: number, h: number, r: number) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const rounded = (w: number, h: number, r: number) => { const g = new T.ShapeGeometry(outline(w, h, r), 12), p = g.attributes.position!, uv = g.attributes.uv!; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; };
class Phone {
  root = new T.Group(); screen: T.MeshBasicMaterial; map = new T.Texture();
  constructor() {
    this.map.colorSpace = T.SRGBColorSpace; this.map.anisotropy = 8; this.map.generateMipmaps = true; this.map.minFilter = T.LinearMipmapLinearFilter; this.screen = new T.MeshBasicMaterial({ map: this.map });
    const face = new T.Mesh(rounded(PW, PH, 0.12), this.screen); face.position.z = 0.0565; const back = new T.Mesh(rounded(PW, PH, 0.12), new T.MeshStandardMaterial({ color: '#2f6b52', roughness: 0.35, metalness: 0.2 })); back.rotation.y = Math.PI; back.position.z = -0.0565;
    const slab = (w: number, h: number, r: number, deep: number, bevel: number, colour: string, rough: number, metal: number) => { const geo = new T.ExtrudeGeometry(outline(w - bevel * 2, h - bevel * 2, r - bevel), { depth: deep - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 16 }); geo.translate(0, 0, -deep / 2 + bevel); const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal })); m.castShadow = true; return m; };
    const body = slab(PW + 0.07, PH + 0.07, 0.155, 0.11, 0.022, '#0d141c', 0.28, 0.55), rim = slab(PW + 0.088, PH + 0.088, 0.164, 0.072, 0.014, '#9db4c2', 0.25, 0.85);
    const logo = group({ at: [0, 0.1, -0.06], turn: [0, Math.PI, 0] }, ...bars(0.031, '#a6d8b9')); this.root.add(body, rim, face, back, logo); this.root.userData.live = true;
  }
  show(image: HTMLImageElement | undefined) { if (!image || this.map.image === image) return; this.map.image = image; this.map.needsUpdate = true; }
}
/** Paper under the stage's lamps is not whiter than the app's own screens. */
const DIM = '#b4b4b4';
/** The logo: four bars, like a voice. */
const TALL = [6, 14, 20, 8];
export const bars = (s: number, colour: string, glow = 0.35) => TALL.map((h, i) => solid(new T.CapsuleGeometry(1.25, h - 2.5, 10, 24), colour, { at: [(i * 6 - 9) * s, 0, 0], size: s, glow, rough: 0.35, live: true }));

export interface Films { a?: HTMLImageElement | undefined; b?: HTMLImageElement | undefined }
export function stage(photos: Record<string, T.Texture>, cover: T.Texture, front: T.Texture, back: T.Texture): World & { films: Films; maa: Person; kabir: Person } {
  const w = world(['#7fa6bd', '#0c1621'], '#ffe6bd', 3.4, [-3.5, 7, 6.5], 0.9, 1.05, [0, 0.8, 0], 5, 0.55), s = w.scene; s.fog = new T.Fog('#0e1b28', 11, 30); s.add(dome('#1d3a50', '#12263a', '#08101a', 60));
  w.floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShaderMaterial({ uniforms: { a: { value: null }, m: { value: new T.Matrix4() }, x: { value: 0 }, glow: { value: new T.Color('#2f7a5c') } }, vertexShader: 'uniform mat4 m; varying vec4 q; varying vec3 p; varying vec3 e; void main() { vec4 g = modelMatrix * vec4(position, 1.); p = g.xyz; q = m * g; e = cameraPosition - g.xyz; gl_Position = projectionMatrix * viewMatrix * g; }',
    fragmentShader: 'uniform sampler2D a; uniform float x; uniform vec3 glow; varying vec4 q; varying vec3 p; varying vec3 e; void main() { vec3 r = texture2D(a, q.xy / q.w).rgb; float f = pow(1. - max(0., normalize(e).y), 3.), d = length((p.xz - vec2(x, .2)) * vec2(1., .8)); vec3 c = mix(vec3(.012, .028, .042), glow * .22, exp(-d * d * .13)); c = mix(c, vec3(.012, .03, .048), smoothstep(7., 22., d)); gl_FragColor = vec4(c + r * (.2 + .6 * f), 1.); }' }));
  w.floor.rotation.x = -Math.PI / 2; s.add(w.floor); const shade = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ opacity: 0.4 })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.002; shade.receiveShadow = true; s.add(shade);
  const halo = (colour: string, size: number, at: V3) => { const q = new T.Sprite(new T.SpriteMaterial({ map: puff(), color: colour, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); q.position.set(...at); q.scale.setScalar(size); s.add(q); return q; };
  const behind = halo('#2f7a5c', 7, [0, 1.6, -2.6]), warm = halo('#c98f3e', 5, [0, 1.2, -2.2]);
  const rimLight = new T.PointLight('#8fe0b4', 9, 9, 1.4), warmLight = new T.PointLight('#ffc36a', 7, 7, 1.5); s.add(rimLight, warmLight);

  const a = new Phone(), b = new Phone(); s.add(a.root, b.root);
  const seat = (x: number) => group({ at: [x, 0, 0] }, pipe(0.5, 0.54, 0.1, '#2f6b52', { at: [0, 0.05, 0.12], rough: 0.4 }, 48), pipe(0.505, 0.505, 0.012, '#ffdf94', { at: [0, 0.098, 0.12], glow: 0.9 }, 48), block(0.44, 0.4, 0.38, '#8a6547', { at: [0, 0.3, -0.02] }, 0.05));
  const maa = new Person(FAMILY.maa), kabir = new Person(FAMILY.kabir), left = group({ live: true, size: 0.62 }), right = group({ live: true, size: 0.62 }); left.add(bake(seat(0)), maa.root); right.add(bake(seat(0)), kabir.root); maa.root.position.set(0, 0.52, 0.03); kabir.root.position.set(0, 0.58, 0.03); s.add(left, right);
  const post = new Card(0.94 * PW, 0.94 * PW * 1.39, cover, back, 0.1, DIM); s.add(post.root);
  // Notes that come out of the board, photos that turn around the phone.
  const said = [['#f3dc7c', 'He would not\ncome down.'], ['#e9b7bd', 'There were six.\nI counted.'], ['#bfe0c4', 'Papa climbed the\ntree himself.'], ['#a9cfe8', 'The whole house\nsmelled of mangoes.']] as const;
  const notes = said.map(([colour, text]) => { const t = paper(512, 512, (g) => { g.fillStyle = colour; g.fillRect(0, 0, 512, 512); g.fillStyle = '#1b2c3d'; g.font = "bold 50px 'Segoe Print', cursive"; g.textAlign = 'center'; text.split('\n').forEach((l, i) => g.fillText(l, 256, 250 + i * 74)); }), c = new Card(0.62, 0.62, t, t, 0, DIM); c.root.add(ball(0.035, '#c9423f', { at: [0, 0.25, 0.03], rough: 0.3 })); s.add(c.root); return c; });
  const prints = ['kitchen', 'mangoes', 'papa', 'home', 'family'].map((name, i) => { const img = photos[name]!.image as HTMLImageElement, t = paper(600, 560, (g) => { g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, 600, 560); g.drawImage(img, 30, 30, 540, 405); g.fillStyle = '#1b2c3d'; g.font = "38px 'Segoe Print', cursive"; g.textAlign = 'center'; g.fillText(['Dal on the fire', 'The old tree', 'After the climb', 'Home', 'All of us'][i]!, 300, 505); }), c = new Card(0.72, 0.672, t, paper(8, 8, (g) => { g.fillStyle = '#e6dfcd'; g.fillRect(0, 0, 8, 8); }), 0, DIM); s.add(c.root); return c; });
  const mark = group({ live: true }, ...bars(0.052, '#6db58d', 0.45)); s.add(mark);
  const ring = [0, 1].map(() => { const r = solid(new T.TorusGeometry(1, 0.012, 8, 120), '#ffdf94', { glow: 1.4, live: true }); s.add(r); return r; });
  const last = new Card(1.32, 0.88, front, back, 0, DIM); s.add(last.root);
  const lamps = Array.from({ length: 26 }, (_, i) => { const q = group({ live: true, size: 0.35 + dice(i, 2) * 0.5 }, pipe(0.13, 0.095, 0.28, '#ffd27a', { glow: 1.5 }), pipe(0.1, 0.1, 0.02, '#a9713a', { at: [0, -0.15, 0] })); s.add(q); return q; });
  const dust = new T.InstancedMesh(new T.SphereGeometry(0.009, 6, 4), new T.MeshBasicMaterial({ color: '#ffe3a6' }), 130), o = new T.Object3D(); dust.frustumCulled = false; s.add(dust);
  const films: Films = {};

  w.update = (t) => {
    const demo = t >= 12.7 && t < 21.5, end = t >= 25; a.show(films.a); b.show(films.b);
    const x = t < 15 ? 0 : t < 21.5 ? stageX(t) : 0; w.middle = [x, 0.8, 0]; for (const l of [w.key, w.dome]) { l.target.position.set(...w.middle); l.target.updateMatrixWorld(); }
    w.floor!.material.uniforms.x!.value = x; behind.position.x = warm.position.x = x; behind.material.opacity = 0.55; warm.material.opacity = demo ? 0.32 : 0.28; rimLight.position.set(x + 2, 2.4, -1.4); warmLight.position.set(x - 2, 1, -0.9);
    // Phones. The second one turns around when it shows something new.
    const up = spring(seg(t, 12.75, 13.7)); a.root.visible = demo && t < 17; a.root.position.set(0.13, mix(4.4, 1.32, up) + 0.02 * Math.sin(t * 1.7), 0); a.root.rotation.set(-0.04, mix(-2.2, -0.2, out(seg(t, 12.75, 13.8))) + 0.05 * (t - 13.8), 0.02);
    const turns = [17, 19].reduce((n, at) => n + both5(seg(t, at, at + 0.55)), 0), land = Math.exp(-Math.max(0, t - 15.95) * 7) * Math.sin(Math.max(0, t - 15.95) * 26) * (t > 15.95 ? 1 : 0);
    b.root.visible = demo && t > 14.6; b.root.position.set(BX - 0.13 + 0.13 * seg(t, 17, 17.5), 1.34 + 0.02 * Math.sin(t * 1.5 + 1), -land * 0.12); b.root.rotation.set(-0.03 - land * 0.1, 0.24 - 0.07 * (t - 16) * (t < 17.5 ? 1 : 0) - (t >= 17.5 ? 0.105 : 0) + 0.1 * Math.sin(Math.max(0, t - 17.5) * 1.1) + turns * Math.PI * 2, -0.02);
    // The people beside them.
    left.visible = demo && t < 17; const rise = spring(seg(t, 13.05, 13.85)); left.position.set(mix(-2.6, -0.5, rise), 0.3 + 0.015 * Math.sin(t * 2), 0.5); left.rotation.y = 0.42; maa.pose(t, { yaw: 0.22 + 0.1 * Math.sin(t * 1.4), nod: -0.05 + 0.05 * Math.sin(t * 3.1), tip: 0.05 * Math.sin(t * 2), smile: 0.85, talk: t > 13.4 && t < 15.1 ? 1 : 0, left: [-0.2, 0.14, 0.27], right: [0.23, 0.34 + 0.08 * Math.sin(t * 5), 0.27] }, 2);
    right.visible = demo && t > 14.6 && t < 17.4; right.position.set(BX + 0.5 + 2.4 * seg(t, 16.95, 17.4) ** 2, 0.3 + 0.015 * Math.sin(t * 2 + 1), 0.5); right.rotation.y = -0.5; kabir.pose(t, { yaw: -0.3, nod: 0.02 - 0.08 * seg(t, 15.9, 16.3), smile: mix(0.35, 1, seg(t, 15.9, 16.4)), left: [-0.2, mix(0.14, 0.36, spring(seg(t, 15.9, 16.6))), 0.27], right: [0.17, 0.14, 0.27] }, 4);
    // The finished postcard leaves one phone and arrives in the other.
    const go = seg(t, 14.95, 15.95), k = both5(seg(t, 15.12, 15.95)), rip = spring(seg(t, 14.95, 15.4)); post.root.visible = go > 0 && go < 1; post.root.position.set(mix(0.16, BX - 0.16, k), 1.36 + Math.sin(k * Math.PI) * 0.42, mix(0.09, 0.09, k) + Math.sin(Math.min(1, go * 1.04) * Math.PI) * 1.15); post.root.rotation.set(0.25 * Math.sin(k * Math.PI), mix(-0.14, 0.2, k) + k * Math.PI * 2, -0.28 * Math.sin(k * Math.PI)); post.root.scale.setScalar(mix(0.86, 1, rip) * mix(1, 0.96, seg(go, 0.85, 1))); post.bend(t, Math.sin(go * Math.PI) * 0.7);
    notes.forEach((n, i) => { const u = spring(seg(t, 17.45 + i * 0.09, 18.3 + i * 0.09)), off = seg(t, 18.85 + i * 0.03, 19.2 + i * 0.03) ** 2, sx = i % 2 ? 1 : -1; n.root.visible = u > 0 && off < 1 && t < 19.4; n.root.position.set(BX + sx * (0.3 + 0.36 * u + 1.5 * off), 1.35 + [0.52, 0.28, -0.72, -0.5][i]! * u + 0.03 * Math.sin(t * 2 + i), mix(-0.35, [-0.3, -0.42, 0.34, 0.3][i]!, u)); n.root.rotation.set(0.05, -sx * 0.25 + 0.1 * Math.sin(t * 1.3 + i), sx * -0.14 + 0.05 * Math.sin(t * 1.7 + i * 2)); n.root.scale.setScalar(0.72 * Math.max(0.01, u)); n.bend(t, 0.35); });
    prints.forEach((p, i) => {
      if (end) { const c = spring(seg(t, 26.15 + i * 0.1, 27.4 + i * 0.1)), q = [[-0.92, 3.2, -0.8], [0.98, 3.36, -1], [-1.1, 0.42, -0.35], [1.12, 0.5, -0.45], [0, 0, 0]][i]!; p.root.visible = i < 4 && c > 0; p.root.position.set(q[0]! * (0.6 + 0.4 * c), q[1]! + 0.06 * Math.sin(t * 1.1 + i * 1.7) - (1 - c) * 0.5, q[2]!); p.root.rotation.set(0.05, 0.22 * Math.sin(t * 0.8 + i * 2), [0.14, -0.12, -0.1, 0.12][i]!); p.root.scale.setScalar(0.86 * Math.max(0.01, c)); p.bend(t, 0.3); return; }
      const u = spring(seg(t, 19.25 + i * 0.07, 20 + i * 0.07)), turn = (i / 5) * Math.PI * 2 + (t - 19.2) * 1.15 + 0.25, hero = i === 4 ? both5(seg(t, 20.32, 20.98)) : 0, off = i === 4 ? 0 : seg(t, 20.5, 20.95) ** 2; p.root.visible = demo && u > 0 && t >= 19.2;
      p.root.position.set(mix(BX + Math.sin(turn) * 1.0 * u * (1 + off), BX, hero), mix(1.3 + (0.12 - 0.72 * Math.cos(turn)) * u + 0.03 * Math.sin(t * 2 + i), 1.42, hero), mix(Math.cos(turn) * 0.8 * u + off, 4.92, hero)); p.root.rotation.set(0.02, mix(0.35 * Math.sin(turn), 0, hero), mix((dice(i, 3) - 0.5) * 0.3, 0, hero)); p.root.scale.setScalar(Math.max(0.01, u) * 0.82); p.bend(t, 0.35 * (1 - hero));
    });
    // The logo, twice: when the name is told, and at the end.
    const first = t < 12.95; mark.visible = first || end; const base = first ? 11.3 : 26.1; mark.position.set(0, first ? 2.02 : 2.42, 0); mark.rotation.y = mix(-1.3, 0, out(seg(t, base, base + 1.1))) + 0.1 * Math.sin((t - base) * 1.3); mark.scale.setScalar(first ? 1.12 * (1 - seg(t, 12.62, 12.92) ** 2) + 0.001 : 0.86);
    mark.children.forEach((m, i) => { const g = spring(seg(t, base + i * 0.07, base + 0.75 + i * 0.07)), beat = 1 + 0.16 * Math.sin(t * 6.5 + i * 1.3) * seg(t, base + 0.7, base + 1.1) * (end ? 1 - seg(t, 28.6, 29.4) : 1); m.scale.set(0.052 * Math.min(1, g * 1.5) + 1e-4, 0.052 * Math.max(0.001, g) * beat, 0.052 * Math.min(1, g * 1.5) + 1e-4); });
    ring.forEach((r, i) => { const u = seg(t, base + 0.05 + i * 0.16, base + 1.1 + i * 0.16); r.visible = mark.visible && u > 0 && u < 1; r.position.copy(mark.position); r.scale.setScalar(0.3 + out(u) * 2.6); r.scale.z = 1 - u; });
    const c = spring(seg(t, 26.35, 27.5)); last.root.visible = end && c > 0; last.root.position.set(0, mix(3.2, 0.56, c) + 0.02 * Math.sin(t * 1.4), 0.55); last.root.rotation.set(-0.16, 0.14 * Math.sin((t - 26) * 0.9) - (1 - c) * 2, 0.035); last.bend(t, 0.12);
    lamps.forEach((q, i) => { q.visible = end || t < 13; q.position.set((dice(i, 3) - 0.5) * 9 + Math.sin(t * 0.7 + i) * 0.15, ((dice(i, 4) * 7 + t * 0.32) % 7) + 0.2, -2.2 - dice(i, 5) * 6); });
    for (let i = 0; i < 130; i++) { o.position.set(x + (dice(i, 1) - 0.5) * 5 + Math.sin(t * 0.6 + i) * 0.1, (dice(i, 2) * 3.6 + t * 0.13 * (0.5 + dice(i, 4))) % 3.6, -0.35 - dice(i, 3) * 2.6); o.scale.setScalar(0.4 + dice(i, 5) * 1.1); o.updateMatrix(); dust.setMatrixAt(i, o.matrix); } dust.instanceMatrix.needsUpdate = true;
  };
  return Object.assign(w, { films, maa, kabir });
}
const both5 = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** The camera follows the postcard to the second phone. */
export const stageX = (t: number) => BX * both5(clamp((t - 15.08) / 0.92));
export function paper(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
