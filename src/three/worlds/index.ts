import * as THREE from 'three';
import type { Environment } from '@/lib/engine/types';
import { random } from '../stones';
import { ground, instances, jsNoise, motes, noise3, sky, water, type GroundLook, type SkyLook, type World, type WorldContext } from './kit';
import { romanFloor, tunnel } from './human';
import * as L from './life';

export type Setting = Environment | 'today' | 'ocean-surface' | 'tube' | 'river' | 'roman';

type Mover = (time: number, eye: number) => void;

/** Builds one lost world: backdrop, ground, and whatever we know lived there. */
export function createWorld(kind: Setting, ctx: WorldContext): World {
  const scene = new THREE.Scene(), uTime: THREE.IUniform = { value: ctx.seed * 7 }, movers: Mover[] = [];
  const { f, n } = jsNoise(ctx.seed), rnd = random(ctx.seed * 31 + 5), has = (id: string) => ctx.life.has(id), many = ctx.detail > 2 ? 1 : 0.6;
  let backdrop: THREE.Mesh;

  const base = (s: SkyLook, g: GroundLook, fog: number, light: { sun: number; sunPower: number; at: [number, number, number]; fill: number; under: number; power: number }) => {
    backdrop = sky(s, uTime); scene.add(backdrop, ground(g, uTime, ctx.detail));
    scene.fog = new THREE.FogExp2(s.low, fog);
    const sun = new THREE.DirectionalLight(light.sun, light.sunPower); sun.position.set(...light.at); scene.add(sun, new THREE.HemisphereLight(light.fill, light.under, light.power));
  };
  const add = <T extends THREE.Object3D>(o: T) => { scene.add(o); return o; };
  const swim = (o: THREE.Object3D, speed: number, range: number, y: number, z: number, phase: number, dir = 1, bob = 0.25) => {
    if (dir < 0) o.rotation.y = Math.PI;
    movers.push(t => { const k = ((t * speed + phase * range * 2) % (range * 2)) - range; o.position.set(k * dir, y + Math.sin(t * 0.5 + phase * 9) * bob, z); o.rotation.z = Math.sin(t * 0.6 + phase * 5) * 0.05; });
    add(o);
  };

  /* ---------- under the sea ---------- */
  const sea = (c: { top: number; mid: number; low: number; a: number; b: number; c: number; clear: number; rays: number; pattern: GroundLook['pattern']; snow: number }) => {
    const h = (x: number, z: number) => (f(x * 0.12, z * 0.12) - 0.5) * 2.2 + (f(x * 0.5, z * 0.5, 3) - 0.5) * 0.3;
    base({ top: c.top, mid: c.mid, low: c.low, sun: [0.08, 0.62, 0.34, 0.5 * c.rays], sunColor: 0xd6fff4 }, { a: c.a, b: c.b, c: c.c, height: h, pattern: c.pattern }, c.clear,
      { sun: 0xe4fff6, sunPower: 2.6 * c.rays + 0.5, at: [6, 20, 4], fill: c.top, under: c.a, power: 1.5 });
    if (c.rays > 0.2) for (let i = 0; i < 7; i++) {
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime, uK: { value: i * 1.7 }, uP: { value: 0.16 * c.rays } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float uTime,uK,uP; ${noise3} void main(){ float s=ns(vec2(vUv.x*7.+uK*9.,uTime*.16+uK)); s*=ns(vec2(vUv.x*17.-uTime*.08,uK)); float a=smoothstep(0.,.3,vUv.x)*smoothstep(1.,.7,vUv.x)*pow(vUv.y,1.4)*s; gl_FragColor=vec4(vec3(.62,.96,.92)*a*uP*4.,1.); }` });
      const r = add(new THREE.Mesh(new THREE.PlaneGeometry(16, 34), m)); r.position.set((i - 3) * 9, 13, -7 - i * 5); r.rotation.z = -0.24; r.renderOrder = 4;
    }
    add(motes(Math.round(c.snow * many), 0xf4fbf4, 0.055, [34, 13, 26], 0.012, uTime, { opacity: 0.65 }));
    return h;
  };
  const seaLife = (h: (x: number, z: number) => number, floor = true) => {
    if (has('mosasaur')) { const o = L.mosasaur(); o.scale.setScalar(1); swim(o, 1.0, 34, 7.2, -28, 0.46, 1, 0.5); }
    if (has('plesiosaur') && (!has('mosasaur') || ctx.seed % 2)) { const o = L.plesiosaur(); o.scale.setScalar(0.95); swim(o, 0.75, 32, 7.4, -22, 0.47, -1, 0.5); }
    if (has('ammonite')) for (let i = 0; i < 6; i++) { const o = L.ammonite(), s = [0.95, 0.5, 0.75, 0.42, 0.7, 0.5][i]; o.scale.setScalar(s); swim(o, 0.16 + i * 0.03, 9 + i * 3, [4.4, 7.2, 2.4, 5.6, 8.4, 3.4][i], [-3.4, -6, -8, -5, -11, -14][i], [0.44, 0.56, 0.53, 0.58, 0.45, 0.4][i], i % 2 ? -1 : 1); }
    if (has('belemnite')) for (let i = 0; i < 9; i++) { const o = L.belemnite(); o.scale.setScalar(0.32); swim(o, 0.9, 13, 6.4 + (i % 3) * 0.5 + n(i, 2) * 0.6, -8 - (i % 4) * 0.8, 0.35 + i * 0.022, -1, 0.1); }
    if (has('nautiloid')) for (let i = 0; i < 4; i++) { const o = L.nautiloid(); o.scale.setScalar([0.85, 0.5, 0.65, 0.4][i]); swim(o, 0.2, 10 + i * 2, [4.8, 7.3, 2.8, 6][i], [-4, -8, -6.5, -12][i], [0.55, 0.45, 0.6, 0.52][i], i % 2 ? 1 : -1); }
    if (has('fish')) { const g = L.fishGeometry(), m = new THREE.MeshStandardMaterial({ color: 0xaec6c6, roughness: 0.32, metalness: 0.4, side: THREE.DoubleSide }), k = Math.round(70 * many);
      const o = instances(g, m, Array.from({ length: k }, () => ({ p: [0, 0, 0] as [number, number, number], s: 0.5 + rnd() * 0.25 }))), at = Array.from({ length: k }, () => [rnd() * 7, rnd() * 2.2, rnd() * 4, rnd() * 6.28]); const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      movers.push(t => { const cx = ((t * 0.9 + 13) % 44) - 22; at.forEach((a, i) => { const w = Math.sin(t * 1.1 + a[3]) * 0.3; mat.compose(new THREE.Vector3(cx + a[0] + w, 7 + a[1] + Math.sin(t * 0.7 + a[0]) * 0.5, -10 - a[2]), q.setFromEuler(e.set(0, Math.sin(t * 7 + a[3]) * 0.22, 0)), new THREE.Vector3(0.55, 0.55, 0.55)); o.setMatrixAt(i, mat); }); o.instanceMatrix.needsUpdate = true; }); add(o); }
    if (!floor) return;
    if (has('trilobite')) add(instances(L.trilobite(), new THREE.MeshStandardMaterial({ color: 0x5b4435, roughness: 0.5 }), L.spread(10, ctx.seed, 5, [-0.9, -9], [0.42, 0.85], (x, z) => h(x, z) * THREE.MathUtils.smoothstep(-z, 0, 2.5) + 0.06)));
    if (has('crinoid')) for (let k = 0; k < 3; k++) L.plant(scene, L.crinoid(k + 2), [0xb07a62, 0xc9a56c, 0x8f6a70][k], L.spread(Math.round(16 * many), ctx.seed + k, 8, [-2, -24], [0.7, 1.35], h));
    if (has('horn-coral')) for (let k = 0; k < 2; k++) L.plant(scene, L.coral(k + 4, true), [0xb98d68, 0x9a6b52][k], L.spread(16, ctx.seed + 9 + k, 7, [-1.2, -18], [0.6, 1.3], h));
    if (has('coral')) for (let k = 0; k < 3; k++) L.plant(scene, L.coral(k + 1), [0xd58a6a, 0xd9b36c, 0xb7687a][k], L.spread(Math.round(14 * many), ctx.seed + 3 + k, 8, [-1.6, -20], [0.7, 1.7], h));
    if (has('urchin')) { const g = new THREE.SphereGeometry(0.2, 16, 10); g.scale(1, 0.72, 0.92); L.plant(scene, g, 0xb8a68c, L.spread(14, ctx.seed + 4, 5, [-0.9, -8], [0.5, 0.95], (x, z) => h(x, z) * THREE.MathUtils.smoothstep(-z, 0, 2.5) + 0.03)); }
  };

  /* ---------- on land ---------- */
  const trees = (h: (x: number, z: number) => number, ok: (x: number, z: number) => boolean, near = -13) => {
    if (has('broadleaf')) for (let k = 0; k < 2; k++) { const t = L.broadleaf(8, k + ctx.seed), s = L.spread(Math.round(20 * many), ctx.seed + k, 9, [near, -52], [0.7, 1.15], h, ok); if (s.length) { add(instances(t.wood, L.matte(0x4b3a2c, 1), s)); L.plant(scene, t.leaves, k ? 0x6f8a45 : 0x567542, s); } }
    if (has('conifer')) for (let k = 0; k < 2; k++) L.plant(scene, L.conifer(9, k + 3), k ? 0x4a6a4a : 0x3d5a42, L.spread(Math.round((has('broadleaf') ? 9 : 26) * many), ctx.seed + 7 + k, 10, [near, -52], [0.6, 1.25], h, ok));
    if (has('palm')) L.plant(scene, L.crown(9, 3.4, 0.5, 0.75, 6, 1.1), 0x5e7a3a, L.spread(Math.round(20 * many), ctx.seed + 2, 7, [near + 3, -24], [0.6, 1.15], h, ok));
    if (has('fern') && !has('grass')) L.plant(scene, L.fern(3), 0x56743c, L.spread(Math.round(60 * many), ctx.seed + 12, 6, [-0.8, -26], [0.45, 1], h, ok));
    if (has('grass')) L.plant(scene, L.tuft(2), 0x8a8a4c, L.spread(Math.round(260 * many), ctx.seed + 14, 6, [-0.3, -22], [0.6, 1.5], h, ok));
  };
  /** A valley with a wandering channel; returns the height function and a "dry ground" test. */
  const valley = (braids: number, depth: number, hills: number) => {
    const bed = (x: number, z: number) => { let m = 9; for (let k = 0; k < braids; k++) { const c = (k - (braids - 1) / 2) * 4.6 + Math.sin(z * 0.16 + k * 2.3) * 3.1 + Math.sin(z * 0.07 + k) * 4 + 1.5; m = Math.min(m, Math.abs(x - c) / (1.15 + 0.5 * Math.sin(z * 0.3 + k * 4) - z * 0.022)); } return m; };
    const h = (x: number, z: number) => { const far = THREE.MathUtils.smoothstep(-z, 26, 75); return 0.28 + (f(x * 0.3, z * 0.3) - 0.5) * 0.5 - depth * (1 - THREE.MathUtils.smoothstep(bed(x, z), 0.45, 1.35)) + far * f(x * 0.05 + 8, z * 0.05) * hills; };
    return { h, dry: (x: number, z: number) => h(x, z) > 0.12 };
  };
  const herd = (make: () => THREE.Group, spots: [number, number, number, number][], h: (x: number, z: number) => number) => spots.forEach(([x, z, s, r], i) => { const o = make(); o.scale.setScalar(s); o.position.set(x, h(x, z), z); o.rotation.y = r; add(o); movers.push(t => { o.rotation.z = Math.sin(t * 0.5 + i * 2) * 0.012; o.position.y = h(x, z) + Math.sin(t * 0.8 + i) * 0.02; }); });

  switch (kind) {
    case 'chalk-sea': seaLife(sea({ top: 0x7fe0dc, mid: 0x2aa3b4, low: 0x1d7f97, a: 0xd8dccb, b: 0xf3f1e2, c: 0xbfcdbd, clear: 0.019, rays: 1, pattern: 'caustics', snow: 520 })); break;
    case 'warm-sea': seaLife(sea({ top: 0x8fe8d2, mid: 0x35b3b0, low: 0x25909a, a: 0xc9b48a, b: 0xe8d9b0, c: 0xa68f68, clear: 0.021, rays: 1.1, pattern: 'caustics', snow: 260 })); break;
    case 'sandy-sea': seaLife(sea({ top: 0x6fc0b0, mid: 0x2f8583, low: 0x24686b, a: 0x8e8a63, b: 0xc0b483, c: 0x5f6a4b, clear: 0.028, rays: 0.8, pattern: 'caustics', snow: 420 })); break;
    case 'muddy-sea': seaLife(sea({ top: 0x5c9486, mid: 0x2b5a57, low: 0x1f4343, a: 0x3d4a48, b: 0x667069, c: 0x55503f, clear: 0.04, rays: 0.5, pattern: 'ripples', snow: 800 })); break;
    case 'deep-sea': sea({ top: 0x04141c, mid: 0x03101a, low: 0x020a11, a: 0x2b2f30, b: 0x4b4d49, c: 0x1f2426, clear: 0.075, rays: 0.05, pattern: 'plain', snow: 900 }); { const lamp = new THREE.PointLight(0xcfe6ff, 60, 26, 1.7); lamp.position.set(-2, 5, 3); add(lamp); } break;
    case 'ocean-surface': {
      base({ top: 0x3d7fb0, mid: 0x9fc6d8, low: 0xd9e6e6, cloud: 0.5, sun: [-0.2, 0.3, 0.1, 0.7], sunColor: 0xfff1d6 }, { a: 0x05222f, b: 0x05222f, c: 0x05222f, height: () => -3 }, 0.012, { sun: 0xffffff, sunPower: 2, at: [-6, 10, -8], fill: 0xbfe0ee, under: 0x0a3342, power: 1 });
      add(water(0, 0x06303f, 0xb9d8de, uTime, 2.2)); break;
    }
    case 'braided-river': {
      const { h, dry } = valley(3, 0.75, 9);
      base({ top: 0x6d8ba3, mid: 0xb4c4c8, low: 0xd8d6c9, cloud: 0.75, sun: [-0.24, 0.16, 0.12, 0.75], sunColor: 0xffe3b0 }, { a: 0x8a7455, b: 0xb29b74, c: 0x6d6a4e, height: h, pattern: 'plain', scale: 1.6 }, 0.016, { sun: 0xffe2b8, sunPower: 3.2, at: [-14, 9, -6], fill: 0xb9ccd6, under: 0x5c4c38, power: 1.3 });
      add(water(0, 0x3c5560, 0xd3dcd8, uTime, 1.3));
      const peb = new THREE.IcosahedronGeometry(0.1, 1); peb.scale(1.3, 0.6, 1); add(instances(peb, L.matte(0xc1a47a, 0.8), L.spread(Math.round(420 * many), ctx.seed + 1, 6, [-0.05, -17], [0.5, 2], h, dry)));
      trees(h, dry);
      if (has('mammoth')) herd(L.mammoth, [[-1.2, -19, 1.15, Math.PI], [2.9, -23, 1.1, Math.PI + 0.25], [1.3, -20.5, 0.55, Math.PI - 0.2], [7.6, -26, 1.1, Math.PI + 0.1], [-6.8, -27, 1.05, Math.PI]], h);
      break;
    }
    case 'floodplain': case 'lake': {
      const lake = kind === 'lake', { h, dry } = valley(lake ? 1 : 1, lake ? 1.1 : 0.7, 10), old = ctx.old > 100 && !has('conifer');
      const lh = lake ? (x: number, z: number) => h(x, z) - 0.9 * THREE.MathUtils.smoothstep(-z, 3, 9) * (1 - THREE.MathUtils.smoothstep(-z, 34, 46)) : h;
      base(old ? { top: 0x7a93a8, mid: 0xc9b99f, low: 0xe5c9a0, cloud: 0.5, sun: [0.2, 0.18, 0.12, 0.8], sunColor: 0xffcf90 } : { top: 0x5f94b8, mid: 0xb5d0cf, low: 0xe6e3c8, cloud: 0.6, sun: [0.22, 0.24, 0.14, 0.7], sunColor: 0xffedbd },
        old ? { a: 0x8a4e31, b: 0xb87850, c: 0x6d3f2c, height: lh, pattern: 'cracks' } : { a: 0x5b5a36, b: 0x847a4d, c: 0x4c5a31, height: lh, pattern: 'plain' }, 0.017, { sun: 0xffe3b4, sunPower: 3.4, at: [12, 11, -5], fill: 0xc4d9dc, under: 0x5a4a30, power: 1.4 });
      add(water(0, old ? 0x6b5344 : 0x43584c, 0xe3dfc6, uTime, 0.7)); trees(lh, (x, z) => lh(x, z) > 0.12);
      if (has('sauropod')) herd(L.sauropod, [[0.6, -34, 0.9, Math.PI - 0.2], [-8, -42, 0.85, 0.2]], lh);
      break;
    }
    case 'coast': {
      const h = (x: number, z: number) => 0.1 + (f(x * 0.16, z * 0.3) - 0.5) * 0.75 + THREE.MathUtils.smoothstep(z, -9, 0) * 0.12 - THREE.MathUtils.smoothstep(-z, 18, 40) * 1.2;
      base({ top: 0x5f9fc0, mid: 0xb9d6d6, low: 0xf0e4c8, cloud: 0.55, sun: [-0.18, 0.2, 0.13, 0.85], sunColor: 0xffe6b8 }, { a: 0xa48d66, b: 0xcdb88e, c: 0x86775a, height: h, pattern: 'ripples', scale: 1.3 }, 0.013, { sun: 0xffe9c6, sunPower: 3.2, at: [-12, 10, -7], fill: 0xc8e0e6, under: 0x705c40, power: 1.3 });
      add(water(0.02, 0x3a7079, 0xe6ecdf, uTime, 0.8)); trees(h, (x, z) => h(x, z) > 0.14, -12); break;
    }
    case 'swamp': {
      const { h, dry } = valley(2, 0.6, 2), pools = (x: number, z: number) => h(x, z) - 0.18;
      base({ top: 0x4e6a52, mid: 0x93a57c, low: 0xb9bd92, sun: [0.12, 0.4, 0.3, 0.55], sunColor: 0xf4f0b8 }, { a: 0x2c2619, b: 0x4d452b, c: 0x3b4a26, height: pools, pattern: 'plain', rough: 0.7 }, 0.036, { sun: 0xf9f3c0, sunPower: 2.6, at: [6, 16, -10], fill: 0xaec09a, under: 0x2f2a1a, power: 1.4 });
      add(water(0, 0x1c2418, 0xaab183, uTime, 0.35));
      if (has('scale-tree')) L.scaleTrees(scene, L.spread(Math.round(38 * many), ctx.seed, 5, [-3.5, -44], [0.75, 1.25], pools));
      if (has('giant-horsetail')) L.plant(scene, L.horsetail(6), 0x66803f, L.spread(Math.round(30 * many), ctx.seed + 3, 6, [-2, -26], [0.5, 1.2], pools));
      trees(pools, (x, z) => dry(x, z), -14);
      if (has('griffinfly')) for (let i = 0; i < 2; i++) { const o = L.griffinfly(); o.scale.setScalar(i ? 0.6 : 0.95); swim(o, 0.7, 9, i ? 6.5 : 4.4, i ? -7 : -2.6, i ? 0.3 : 0.52, i ? -1 : 1, 0.5); movers.push(t => { const w = Math.sin(t * 34) * 0.3; o.children.forEach(c => { if (c.name) c.rotation.x = -Math.PI / 2 + w * (c.name === 'wl' ? 1 : -1); }); }); }
      add(motes(Math.round(160 * many), 0xf3efc0, 0.05, [22, 10, 18], -0.004, uTime, { sway: 2, glow: true, opacity: 0.5 })); break;
    }
    case 'desert': {
      // Long windward backs, short steep lee faces, crests that wander.
      const h = (x: number, z: number) => { const u = x * 0.028 - z * 0.062 + f(x * 0.035, z * 0.03, 2) * 1.9, w = u - Math.floor(u), s = w < 0.72 ? THREE.MathUtils.smootherstep(w / 0.72, -0.15, 1.35) / 0.93 : Math.pow((1 - w) / 0.28, 1.15); return s * (1.1 - z * 0.062) * THREE.MathUtils.smoothstep(-z, 0, 9) * (0.55 + 0.75 * f(x * 0.03 + 4, z * 0.05, 2)) + 0.05; };
      base({ top: 0x5a8bb0, mid: 0xe1c79a, low: 0xf0c48a, sun: [0.2, 0.22, 0.11, 1.1], sunColor: 0xffd793 }, { a: 0xc67a45, b: 0xdc9a5e, c: 0xb8663a, height: h, pattern: 'dunes', fine: true }, 0.009, { sun: 0xffd9a0, sunPower: 5, at: [15, 5.5, -5], fill: 0xd8c3a5, under: 0x8a4a26, power: 0.9 });
      add(motes(Math.round(200 * many), 0xf0c48f, 0.035, [30, 4, 20], 0.01, uTime, { sway: 9, opacity: 0.5 })); break;
    }
    case 'ice-sheet': {
      const h = (x: number, z: number) => (f(x * 0.35, z * 0.35) - 0.4) * 0.9 + THREE.MathUtils.smoothstep(-z + (f(x * 0.13, 3) - 0.5) * 9, 17, 21) * (9 + f(x * 0.3, z * 0.3) * 4) + THREE.MathUtils.smoothstep(-z, 24, 90) * 9;
      base({ top: 0x6f8ea6, mid: 0xb9ccd6, low: 0xdfe8ea, cloud: 0.7, sun: [-0.26, 0.24, 0.12, 0.6], sunColor: 0xfff0d8 }, { a: 0x9fb6c0, b: 0xe9f1f3, c: 0x6e6a62, height: h, pattern: 'plain', rough: 0.6, scale: 0.8 }, 0.014, { sun: 0xfff0dc, sunPower: 3, at: [-14, 9, 3], fill: 0xbcd6e6, under: 0x5e7482, power: 1.5 });
      const rock = new THREE.IcosahedronGeometry(0.4, 1), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.75 + n(p.getX(i) * 9, p.getY(i) * 9) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rock.computeVertexNormals();
      add(instances(rock, L.matte(0x57534e, 0.95), L.spread(Math.round(120 * many), ctx.seed, 7, [-0.4, -17], [0.25, 1.5], h)));
      add(motes(Math.round(700 * many), 0xffffff, 0.06, [30, 12, 22], 0.05, uTime, { sway: 8, opacity: 0.85 })); break;
    }
    case 'cold-steppe': {
      const { h, dry } = valley(1, 0.3, 7);
      base({ top: 0x7490a6, mid: 0xc4ced0, low: 0xe4ddcc, cloud: 0.6, sun: [-0.22, 0.14, 0.1, 0.8], sunColor: 0xffdfae }, { a: 0x7d7250, b: 0xa89a6d, c: 0xdfe2df, height: h, pattern: 'polygons' }, 0.015, { sun: 0xffe0b4, sunPower: 3, at: [-14, 7, -5], fill: 0xbccdd6, under: 0x5a4d38, power: 1.3 });
      trees(h, dry); if (has('mammoth')) herd(L.mammoth, [[0.8, -18, 1.1, 0], [-3.4, -22, 1, 0.2], [5, -25, 1.05, -0.1]], h); break;
    }
    case 'eruption': {
      // Runny basalt pours from long cracks. Stickier ash and rhyolite build a steep cone.
      const cone = ctx.rock === 'tuff' || ctx.rock === 'rhyolite', bend = (x: number) => Math.sin(x * 0.17 + ctx.seed) * 3 + (f(x * 0.2, 5) - 0.5) * 3;
      const h = (x: number, z: number) => (f(x * 0.4, z * 0.4) - 0.5) * 0.9 + (cone ? Math.max(0, 15 - Math.hypot(x + 9, z + 58) * 0.62) : 2.6 * Math.exp(-(((z + 33 - bend(x)) / 4.5) ** 2)) * (0.6 + f(x * 0.35, 9) * 0.8)) + THREE.MathUtils.smoothstep(-z, 40, 85) * f(x * 0.05, z * 0.05) * 11;
      base({ top: 0x14131a, mid: 0x352629, low: 0x7a3b28, cloud: 0.95, cloudColor: 0x3a3135, sun: cone ? [-0.16, 0.3, 0.12, 1.5] : [0, 0.03, 0.3, 0.9], sunColor: 0xff6a24 }, { a: 0x17161a, b: 0x322e2f, c: 0x40322d, height: h, pattern: 'lava', scale: 0.7, rough: 0.6 }, 0.015, { sun: 0xff9a5a, sunPower: 2.2, at: [-4, 7, -24], fill: 0x7a6670, under: 0x40180c, power: 1.3 });
      const k = Math.round((cone ? 520 : 1700) * many), vents = Array.from({ length: 9 }, (_, i) => { const x = (i - 4) * 5 + (rnd() - 0.5) * 4; return [x, 1.6 + rnd(), -33 + bend(x), cone ? 1 : 0.35 + rnd() * 0.75]; });
      const seeds = new Float32Array(k * 3).map(() => rnd()), at = new Float32Array(k * 4); for (let i = 0; i < k; i++) at.set(cone ? [-9, 14.6, -57, 1] : vents[i % 9], i * 4);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seeds, 3)); g.setAttribute('vent', new THREE.BufferAttribute(at, 4));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime }, vertexShader: 'attribute vec4 vent; uniform float uTime; varying float vT; void main(){ vec3 s=position; float t=fract(uTime*(.16+.1*s.z)+s.x*7.); vT=t; float a=s.y*6.28, v=(.4+s.z)*3.6, k=vent.w; vec3 p=vent.xyz+vec3(cos(a)*v*t*1.5*k, (t*(19.+s.z*12.)-t*t*(26.+s.x*8.))*k, sin(a)*v*t*k); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(3.4-2.*t)*(.6+s.z)*126./-mv.z; }', fragmentShader: 'varying float vT; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(1.,.8,.4),vec3(.9,.16,.02),vT)*smoothstep(.5,.1,d)*(1.-vT*.5),1.); }' });
      const p = add(new THREE.Points(g, m)); p.frustumCulled = false;
      const glow = new THREE.PointLight(0xff5a18, 900, 60, 1.6); glow.position.set(cone ? -9 : 0, cone ? 20 : 7, cone ? -50 : -27); add(glow); movers.push(t => { glow.intensity = 800 + Math.sin(t * 3.1) * 140 + Math.sin(t * 7.7) * 90; });
      add(motes(Math.round(300 * many), 0xff8a3a, 0.045, [30, 12, 22], -0.03, uTime, { sway: 5, glow: true })); break;
    }
    case 'evaporating-sea': {
      const h = (x: number, z: number) => (f(x * 0.2, z * 0.2) - 0.5) * 0.4 + 0.06 - THREE.MathUtils.smoothstep(-z, 12, 30) * 0.5;
      base({ top: 0x6fa3c0, mid: 0xe9d2b8, low: 0xf6dfc6, sun: [0.1, 0.34, 0.12, 1.1], sunColor: 0xfff2d0 }, { a: 0xe9e2d6, b: 0xffffff, c: 0xe0b6a4, height: h, pattern: 'polygons', rough: 0.5 }, 0.013, { sun: 0xfff1d8, sunPower: 3.6, at: [8, 14, -8], fill: 0xe6e0d8, under: 0xb08c78, power: 1.2 });
      add(water(-0.02, 0x9a6f72, 0xf4dcc8, uTime, 0.3)); break;
    }
    case 'hot-soil': {
      const { h, dry } = valley(1, 0.5, 8);
      base({ top: 0x68808a, mid: 0xb0b6a4, low: 0xd6bd98, cloud: 0.95, cloudColor: 0xb7bab2, sun: [0.15, 0.3, 0.2, 0.35], sunColor: 0xffe3b0 }, { a: 0x7d2f18, b: 0xae5228, c: 0x5c2313, height: h, pattern: 'plain', rough: 0.6 }, 0.026, { sun: 0xffe6c0, sunPower: 2.2, at: [8, 14, -6], fill: 0xbec8bd, under: 0x6a2a14, power: 1.6 });
      add(water(0, 0x6a2c18, 0xd8b994, uTime, 0.6)); trees(h, dry, -13); break;
    }
    case 'tube': case 'river': {
      const iron = kind === 'tube';
      base({ top: 0x050607, mid: 0x050607, low: 0x050607 }, { a: 0x0a0c0d, b: 0x0a0c0d, c: 0x0a0c0d, height: () => -7 }, 0.012, { sun: 0xffe6c4, sunPower: 1.1, at: [-6, 9, 12], fill: 0x9fb4c0, under: 0x2a2420, power: 0.45 });
      add(tunnel(iron ? 'iron' : 'brick', uTime));
      for (let i = 0; i < 5; i++) { const l = add(new THREE.PointLight(iron ? 0xffe2b0 : 0xffb469, iron ? 26 : 20, 16, 1.6)), z = -4 - i * 12; l.position.set(Math.pow(z / 70, 2) * 16 - 1.4, 6.6, z); }
      const glow = add(new THREE.PointLight(0xfff2d6, 0, 60, 1.2)); glow.position.set(9, 4.6, -56); if (iron) movers.push(t => { const k = (t * 0.06) % 1; glow.intensity = 260 * Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.6)), 4); });
      break;
    }
    case 'roman': {
      base({ top: 0x1b1410, mid: 0x3a2a1c, low: 0x5a412a, sun: [-0.1, 0.12, 0.2, 0.5], sunColor: 0xffb870 }, { a: 0x33241a, b: 0x4a3626, c: 0x2a1d14, height: (x, z) => -0.1 + THREE.MathUtils.smoothstep(-z, 15, 30) * 4 * f(x * 0.1, z * 0.1), pattern: 'plain' }, 0.03, { sun: 0xffd49a, sunPower: 3.2, at: [-9, 8, 5], fill: 0xa8a090, under: 0x3a2618, power: 0.9 });
      add(romanFloor(ctx.seed)); add(motes(Math.round(160 * many), 0xffd9a0, 0.04, [22, 9, 16], 0.01, uTime, { glow: true, opacity: 0.4 })); break;
    }
    case 'today': {
      // Dressed to match what a satellite sees here now. Nothing recorded, nothing drawn but bare ground.
      const c = ctx.surface, lat = Math.abs(ctx.latitude ?? 50), cold = lat > 55, wet = c === 'water' || c === 'wetland' || c === 'mangroves';
      const green: [number, number, number] = [0x3f5a26, 0x6c8a3a, 0x8b9a4e];
      const [a, b, d] = c === 'bare' ? (lat < 38 ? [0xa97f52, 0xcfa977, 0x8f6a47] : [0x5d5852, 0x8a837a, 0x6b6a55]) : c === 'snow' ? [0xc3d4dd, 0xf2f6f8, 0xdfe8ec] : c === 'built' ? [0x5f5c58, 0x8b8782, 0x77726b] : c === 'crops' ? [0x6a5a34, 0x9a8a4a, 0x7f8f43] : c === 'shrubs' ? [0x77683f, 0xa39263, 0x66703c] : c === 'moss' ? [0x4f5636, 0x7b8152, 0x5b554c] : c === null || c === 'water' ? [0x7a7163, 0x9a8f7f, 0x6a6458] : green;
      const flat = c === 'built' ? 0.12 : wet ? 0.35 : 1;
      const h = (x: number, z: number) => ((f(x * 0.14, z * 0.14) - 0.5) * 1.1 + THREE.MathUtils.smoothstep(-z, 22, 80) * f(x * 0.05, z * 0.05) * (c === 'water' ? 0 : 9)) * flat - (c === 'water' ? 0.75 * THREE.MathUtils.smoothstep(-z, 0.5, 3) : 0);
      const near = (x: number, z: number) => h(x, z) * THREE.MathUtils.smoothstep(-z, 0, 2.5), anywhere = () => true;
      base({ top: 0x4d8fc0, mid: 0xaed3e2, low: c === 'bare' && lat < 38 ? 0xf0dcb8 : 0xe9e8dc, cloud: c === 'bare' && lat < 38 ? 0.1 : 0.62, sun: [0.2, 0.26, 0.13, 0.8], sunColor: 0xfff0c8 }, { a, b, c: d, height: h, pattern: 'plain', scale: c === 'built' ? 0.8 : 1.3 }, c === 'built' ? 0.027 : 0.013, { sun: 0xfff0cf, sunPower: 3.4, at: [11, 12, -4], fill: 0xc3dde8, under: 0x4a4a3a, power: 1.5 });
      const lawn = (count: number, size: [number, number], tints: [number, number], far = -13) => { for (let k = 0; k < 2; k++) L.plant(scene, L.tuft(k + 5, 22, 0.42), tints[k], L.spread(Math.round(count * many), ctx.seed + 40 + k, 5, [0, far], size, near)); };
      if (c === 'grass' || c === 'trees') lawn(900, [0.55, 1.35], [0x5f8433, 0x86a043]);
      if (c === 'crops') lawn(1300, [0.8, 1.1], [0x7c9a3a, 0xb0a24a], -20);
      if (c === 'shrubs') lawn(110, [0.5, 1.5], [0x7a7f45, 0x9a8c55], -26);
      if (c === 'moss') lawn(260, [0.2, 0.45], [0x6d7a40, 0x8f8a58]);
      if (c === 'wetland' || c === 'mangroves') lawn(700, [0.7, 1.9], [0x6d8440, 0x9a9a58], -18);
      if (wet) add(water(c === 'water' ? -0.12 : 0.02, 0x2d5566, 0xcfe2e6, uTime, 0.8));
      if (c === 'trees' || c === 'mangroves') { if (cold) for (let k = 0; k < 2; k++) L.plant(scene, L.conifer(9, k + 3), k ? 0x4a6a4a : 0x3d5a42, L.spread(Math.round(26 * many), ctx.seed + k, 9, [-12, -50], [0.6, 1.25], h, anywhere)); else for (let k = 0; k < 2; k++) { const t = L.broadleaf(8, k + ctx.seed), s = L.spread(Math.round(20 * many), ctx.seed + k, 9, [-12, -50], [0.7, 1.2], h, anywhere); add(instances(t.wood, L.matte(0x4b3a2c, 1), s)); L.plant(scene, t.leaves, k ? 0x6f8a45 : 0x567542, s); } }
      if (c === 'built') {
        // Plain blocks in haze: "a town is here", not a picture of this street.
        const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat = L.matte(0xffffff, 0.9);
        mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = (instanceMatrix*vec4(position,1.)).xyz; vN2 = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying vec3 vN2;').replace('#include <color_fragment>', '#include <color_fragment>\nif(abs(vN2.y)<.5){ vec2 q=vec2(abs(vN2.x)>.5?vB.z:vB.x, vB.y)/vec2(.95,1.35), w=fract(q); float n=step(.28,w.x)*step(w.x,.72)*step(.25,w.y)*step(w.y,.78); diffuseColor.rgb*=mix(1.,.34,n); }'); };
        mat.customProgramCacheKey = () => 'block';
        const o = new THREE.InstancedMesh(box, mat, 46), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
        for (let i = 0; i < 46; i++) { const row = i % 3, x = (i - 23) * 1.55 + rnd(), w = 3 + rnd() * 3, t = 4 + rnd() * 5 + row * 3.4; o.setMatrixAt(i, mm.compose(new THREE.Vector3(x * (1 + row * 0.5), -0.3, -19 - row * 9 - rnd() * 3), q, new THREE.Vector3(w, t, 5))); o.setColorAt(i, col.set([0xb7a68d, 0xa5786a, 0xcfc6b6, 0x9a958c, 0xc0b09a][Math.floor(rnd() * 5)])); }
        o.frustumCulled = false; add(o);
      }
      break;
    }
    default: {
      // Evidence too thin to paint a scene: an empty, misty horizon says so.
      const h = (x: number, z: number) => (f(x * 0.1, z * 0.1) - 0.5) * 1.2;
      base({ top: 0x767672, mid: 0x9d9a92, low: 0xb5b0a5, cloud: 0.4, cloudColor: 0xb8b4aa }, { a: 0x79736a, b: 0x979086, c: 0x68635b, height: h }, 0.05, { sun: 0xfff4e4, sunPower: 1, at: [4, 12, 4], fill: 0xc6c1b6, under: 0x5c564c, power: 1.6 });
    }
  }

  movers.forEach(m => m(uTime.value, 5));
  return {
    scene,
    update(time, eye) {
      if (ctx.motion) { uTime.value = ctx.seed * 7 + time; movers.forEach(m => m(uTime.value, eye)); }
      // The horizon stays level with the viewer, as a real one does.
      backdrop.position.y = eye + 15; ((backdrop.material as THREE.ShaderMaterial).uniforms.uEye).value = eye - 0.6;
    },
    dispose() {
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mm = m.material; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(x => x.dispose()); if (o instanceof THREE.InstancedMesh) o.dispose(); });
    },
  };
}
