/** The reel's camera. Every picture is the average of many: the lens, the lamps and the clock move a little between them, which gives real soft
 *  shadows, a shallow focus and movement blur. */
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { V3 } from './clay.ts';

export const W = 1080, H = 1920, FPS = 30, LENGTH = 30;
export interface World { scene: T.Scene; key: T.DirectionalLight; dome: T.DirectionalLight; from: V3; soft: number; middle: V3; sky: [string, string]; floor?: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; update(t: number, shake: [number, number]): void }
export interface View { world: World; eye: V3; to: V3; fov: number; focus?: number; lens?: number; roll?: number; shift?: number }
/** split: 0 shows only the first view, 1 only the second. `edge` is how soft their border is, `tilt` its slope. */
export interface Picture { views: View[]; split?: number; edge?: number; tilt?: number; wave?: number; fade?: number; light?: number; warm?: number; shutter?: number; bloom?: number; dark?: number }

export function world(sky: [string, string], keyColour: string, key: number, from: V3, soft: number, dome: number, middle: V3, reach: number, env = 0.25): World {
  const scene = new T.Scene(), lamp = (colour: string, power: number, size: number) => {
    const l = new T.DirectionalLight(colour, power); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.012; const c = l.shadow.camera; c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 0.5; c.far = reach * 6; l.target.position.set(...middle); scene.add(l, l.target); return l;
  };
  scene.environmentIntensity = env; scene.background = new T.Color(sky[1]);
  return { scene, key: lamp(keyColour, key, 2048), dome: lamp(sky[0], dome, 1024), from, soft, middle, sky, update() {} };
}
const halton = (i: number, b: number) => { let f = 1, r = 0; for (let n = i + 1; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r; };

const VERT = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Camera {
  gl: T.WebGLRenderer; private one: T.WebGLRenderTarget; private sums: T.WebGLRenderTarget[]; private small: T.WebGLRenderTarget[]; private cam = new T.PerspectiveCamera(); private flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad = new T.Mesh(new T.PlaneGeometry(2, 2)); private page = new T.Scene();
  private add: T.ShaderMaterial; private blur: T.ShaderMaterial; private last: T.ShaderMaterial; private env: T.Texture; private glass: T.WebGLRenderTarget;
  constructor(scale = 1) {
    this.gl = new T.WebGLRenderer({ preserveDrawingBuffer: true, powerPreference: 'high-performance' }); this.gl.setSize(W, H, false); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap; this.gl.toneMapping = T.NoToneMapping;
    const target = (w: number, h: number, type: T.TextureDataType, depth = false) => new T.WebGLRenderTarget(Math.round(w), Math.round(h), { type, depthBuffer: depth, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.one = target(W * scale, H * scale, T.HalfFloatType, true); this.glass = target(W / 2, H / 2, T.HalfFloatType, true); this.sums = [0, 1].map(() => target(W * scale, H * scale, T.FloatType)); this.small = [4, 4, 16, 16].map((k) => target(W / k, H / k, T.HalfFloatType));
    this.gl.getContext().getExtension('EXT_float_blend'); this.gl.getContext().getExtension('OES_texture_float_linear');
    this.add = new T.ShaderMaterial({ uniforms: { a: { value: null }, k: { value: 1 } }, vertexShader: VERT, fragmentShader: 'uniform sampler2D a; uniform float k; varying vec2 v; void main() { gl_FragColor = vec4(min(texture2D(a, v).rgb, vec3(12.)) * k, 1.); }', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false });
    this.blur = new T.ShaderMaterial({ uniforms: { a: { value: null }, d: { value: new T.Vector2() }, cut: { value: 0 } }, vertexShader: VERT, depthTest: false, fragmentShader: 'uniform sampler2D a; uniform vec2 d; uniform float cut; varying vec2 v; void main() { vec3 s = vec3(0.); float n = 0.; for (int i = -8; i <= 8; i++) { float w = exp(-float(i * i) / 22.); vec3 c = texture2D(a, v + d * float(i)).rgb; float l = max(c.r, max(c.g, c.b)); s += c * w * (cut > 0. ? smoothstep(cut, cut + .7, l) : 1.); n += w; } gl_FragColor = vec4(s / n, 1.); }' });
    this.last = new T.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, g1: { value: null }, g2: { value: null }, split: { value: 0 }, edge: { value: 0.001 }, tilt: { value: 0 }, wave: { value: 0 }, t: { value: 0 }, fade: { value: 0 }, light: { value: 0 }, warm: { value: 0 }, bloom: { value: 1 }, dark: { value: 0 } }, vertexShader: VERT, depthTest: false, fragmentShader: `
      uniform sampler2D a, b, g1, g2; uniform float split, edge, tilt, wave, t, fade, light, warm, bloom, dark; varying vec2 v;
      // Khronos neutral: colours of the app's screens stay what they are.
      vec3 tone(vec3 c) { float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, q = 1. - d * d / (p + d - .76); c *= q / p; float g = 1. - 1. / (.15 * (p - q) + 1.); return mix(c, vec3(q), g); }
      float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + t * 7.13) * 43758.5453); }
      void main() {
        // The second view fills the picture from below.
        float line = split + (v.x - .5) * tilt + sin(v.x * 7. + t * 1.6) * wave, k = split >= 1. ? 1. : split <= 0. ? 0. : 1. - smoothstep(line - edge, line + edge, v.y);
        vec3 c = mix(texture2D(a, v).rgb, texture2D(b, v).rgb, k); c += (texture2D(g1, v).rgb * .22 + texture2D(g2, v).rgb * .34) * bloom;
        c *= mix(vec3(1.), vec3(1.07, 1., .88), warm); c = c * (1. + 3. * light) + light * light * vec3(1., .86, .6); c = tone(c);
        c = mix(c, c * c * (3. - 2. * c), .22); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.07);
        vec2 e = v - .5; c *= 1. - .5 * smoothstep(.32, .86, length(e * vec2(.86, 1.))); c *= 1. - dark * smoothstep(.55, .92, v.y); c *= 1. - fade;
        gl_FragColor = vec4(pow(max(c, 0.), vec3(1. / 2.2)) + (rnd(v) - .5) * .018, 1.);
      }` });
    const pm = new T.PMREMGenerator(this.gl); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.quad.frustumCulled = false; this.page.add(this.quad);
  }
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.page, this.flat); }
  draw(t: number, p: Picture, samples: number) {
    const { gl, cam, one } = this, shutter = (p.shutter ?? 0.5) / FPS; gl.autoClear = true;
    p.views.forEach((_, n) => { gl.setRenderTarget(this.sums[n]!); gl.setClearColor(0, 1); gl.clear(); });
    for (let s = 0; s < samples; s++) {
      const now = t + ((s + 0.5) / samples - 0.5) * shutter, a = halton(s, 2), b = halton(s, 3), c = halton(s, 5), d = halton(s, 7), shake: [number, number] = [a - 0.5, c - 0.5], views = (samples > 1 ? this.look!(now, t) : p).views;
      p.views.forEach((_, n) => {
        const v = views[Math.min(n, views.length - 1)]!, w = v.world; w.scene.environment = this.env; w.update(now, shake);
        const m = new T.Vector3(...w.middle), from = new T.Vector3(...w.from), side = new T.Vector3().crossVectors(from, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(side, from).normalize(), r1 = Math.sqrt(a) * w.soft, a1 = b * 6.2832;
        w.key.position.copy(m).add(from).addScaledVector(side, Math.cos(a1) * r1).addScaledVector(up, Math.sin(a1) * r1);
        // The whole sky is a lamp too: a different place in it every time.
        const r2 = Math.sqrt(c) * 0.97, a2 = d * 6.2832, y = Math.sqrt(1 - r2 * r2); w.dome.position.copy(m).add(new T.Vector3(Math.cos(a2) * r2, y, Math.sin(a2) * r2).multiplyScalar(from.length()));
        const eye = new T.Vector3(...v.eye), to = new T.Vector3(...v.to), far = v.focus ?? eye.distanceTo(to), lens = v.lens ?? 0.03, r3 = Math.sqrt(d) * lens, a3 = a * 6.2832;
        cam.fov = v.fov; cam.aspect = W / H; cam.near = 0.1; cam.far = 400; cam.position.copy(eye); cam.up.set(Math.sin(v.roll ?? 0), Math.cos(v.roll ?? 0), 0); cam.lookAt(to); cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        const dx = Math.cos(a3) * r3, dy = Math.sin(a3) * r3; cam.position.add(new T.Vector3(dx, dy, 0).applyQuaternion(cam.quaternion));
        const tall = 2 * Math.tan(T.MathUtils.degToRad(v.fov) / 2), e = cam.projectionMatrix.elements; e[8]! += (-2 * dx) / (far * tall * (W / H)) + (b - 0.5) * 2 / W; e[9]! += (-2 * dy) / (far * tall) + (c - 0.5) * 2 / H + (v.shift ?? 0); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
        if (w.floor) this.mirror(w, eye, to, shake);
        gl.setRenderTarget(one); gl.setClearColor(0, 1); gl.render(w.scene, cam); gl.shadowMap.autoUpdate = true;
        this.add.uniforms.a!.value = one.texture; this.add.uniforms.k!.value = 1 / samples; gl.autoClear = false; this.pass(this.add, this.sums[n]!); gl.autoClear = true;
      });
    }
    const [s1, s2, s3, s4] = this.small as [T.WebGLRenderTarget, T.WebGLRenderTarget, T.WebGLRenderTarget, T.WebGLRenderTarget], u = this.last.uniforms, main = this.sums[(p.split ?? 0) > 0.5 ? 1 : 0]!;
    const soft = (from: T.Texture, to: T.WebGLRenderTarget, x: number, y: number, cut = 0) => { const q = this.blur.uniforms; q.a!.value = from; q.d!.value.set(x, y); q.cut!.value = cut; this.pass(this.blur, to); };
    soft(main.texture, s1, 2 / W, 0, 0.95); soft(s1.texture, s2, 0, 4 / H); soft(s2.texture, s3, 12 / W, 0); soft(s3.texture, s4, 0, 14 / H);
    u.a!.value = this.sums[0]!.texture; u.b!.value = this.sums[1]!.texture; u.g1!.value = s2.texture; u.g2!.value = s4.texture; u.t!.value = t;
    u.split!.value = p.split ?? 0; u.edge!.value = p.edge ?? 0.001; u.tilt!.value = p.tilt ?? 0; u.wave!.value = p.wave ?? 0; u.fade!.value = p.fade ?? 0; u.light!.value = p.light ?? 0; u.warm!.value = p.warm ?? 0; u.bloom!.value = p.bloom ?? 1; u.dark!.value = p.dark ?? 0;
    this.pass(this.last, null);
  }
  /** What a polished floor at height 0 shows. It leans a little differently every time, so the reflection gets softer with distance. */
  private mirror(w: World, eye: T.Vector3, to: T.Vector3, [a, b]: [number, number]) {
    const { gl, cam, glass } = this, m = this.under, f = w.floor!; m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    m.position.set(eye.x, -eye.y, eye.z); m.up.set(0, -1, 0); m.lookAt(to.x + a * 0.09, -to.y + b * 0.22, to.z); m.updateMatrixWorld(); m.scale.set(1, 1, 1);
    const u = f.material.uniforms; u.m!.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse); u.a!.value = glass.texture;
    f.visible = false; gl.setRenderTarget(glass); gl.setClearColor(0, 1); gl.render(w.scene, m); f.visible = true; gl.shadowMap.autoUpdate = false;
  }
  private under = new T.PerspectiveCamera();
  /** What is seen at `now`, in the shot that belongs to `t`: blur never reaches over a cut. */
  look?: (now: number, t: number) => Picture;
}

/** Where something in the world is on the picture, in pixels. */
export function spot(v: View, at: V3): [number, number] {
  const c = new T.PerspectiveCamera(v.fov, W / H, 0.1, 400); c.position.set(...v.eye); c.up.set(Math.sin(v.roll ?? 0), Math.cos(v.roll ?? 0), 0); c.lookAt(...v.to); c.updateMatrixWorld(); const p = new T.Vector3(...at).project(c); return [(p.x * 0.5 + 0.5) * W, (0.5 - (p.y - (v.shift ?? 0)) * 0.5) * H];
}
