import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from '../stones';
import { instances, jsNoise, noise3 } from './kit';

const matte = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide });
const merge = (list: THREE.BufferGeometry[]) => mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }))!;

/** A tube of changing thickness along a path: tails, necks, trunks, horns. */
export function limb(points: [number, number, number][], radii: number[], sides = 10, flat = 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n = points.length * 7;
  const g = new THREE.TubeGeometry(curve, n, 1, sides, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, k = t * (radii.length - 1), a = Math.floor(k), r = THREE.MathUtils.lerp(radii[a], radii[Math.min(radii.length - 1, a + 1)], THREE.MathUtils.smoothstep(k - a, 0, 1));
    curve.getPointAt(t, c);
    for (let j = 0; j <= sides; j++) { const x = i * (sides + 1) + j; v.fromBufferAttribute(p, x).sub(c).multiplyScalar(r); v.z *= flat; v.add(c); p.setXYZ(x, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return g;
}
const paddle = (len: number, w: number) => { const s = new THREE.Shape(); s.moveTo(0, w * 0.35); s.bezierCurveTo(len * 0.4, w * 0.9, len * 0.85, w * 0.5, len, -w * 0.3); s.bezierCurveTo(len * 0.7, -w * 0.6, len * 0.3, -w * 0.6, 0, -w * 0.35); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 }); };

export function ammonite(): THREE.Group {
  const g = new THREE.Group(), pts: [number, number, number][] = [], radii: number[] = [];
  for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI * 2 * 2.6, r = 0.07 * Math.exp(a * 0.163); pts.push([Math.cos(a) * r, Math.sin(a) * r, 0]); radii.push(r * 0.4); }
  const shell = limb(pts, radii, 14, 0.8), p = shell.attributes.position, n = shell.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / 15) / (p.count / 15), rib = Math.sin(ring * 260) * 0.5 + 0.5, k = 0.02 * rib * (0.3 + ring);
    p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k);
    c.setHSL(0.07, 0.42, 0.34 + rib * 0.26); col.set([c.r, c.g, c.b], i * 3);
  }
  shell.setAttribute('color', new THREE.BufferAttribute(col, 3)); shell.computeVertexNormals();
  g.add(new THREE.Mesh(shell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 })));
  const end = pts.at(-1)!, soft = matte(0xb98a76, 0.6);
  for (let k = 0; k < 9; k++) { const o = (k - 4) * 0.055, l = 0.45 + (k % 3) * 0.13; g.add(new THREE.Mesh(limb([[end[0], end[1], o], [end[0] - 0.12 + o * 0.4, end[1] + l * 0.55, o * 1.6], [end[0] - 0.05 + o, end[1] + l, o * 2.2]], [0.045, 0.03, 0.008], 6), soft)); }
  return g;
}
export function belemnite(color = 0x9b7f79): THREE.Group {
  const g = new THREE.Group(), m = matte(color, 0.5);
  g.add(new THREE.Mesh(limb([[-1, 0, 0], [-0.4, 0, 0], [0.4, 0, 0], [0.8, 0, 0]], [0.02, 0.17, 0.2, 0.13], 10), m));
  for (const s of [-1, 1]) { const f = new THREE.Mesh(paddle(0.42, 0.22), m); f.position.set(-0.8, 0, 0); f.rotation.x = s * 1.4; f.rotation.y = 0.3 * s; g.add(f); }
  for (let k = 0; k < 6; k++) g.add(new THREE.Mesh(limb([[0.8, (k - 2.5) * 0.04, 0], [1.2, (k - 2.5) * 0.07, 0.03], [1.55, (k - 2.5) * 0.09, 0]], [0.035, 0.025, 0.006], 5), m));
  return g;
}
export function nautiloid(): THREE.Group {
  const g = new THREE.Group(), cone = new THREE.CylinderGeometry(0.24, 0.015, 3, 16, 24); cone.rotateZ(-Math.PI / 2);
  const p = cone.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const s = Math.sin(p.getX(i) * 13 + Math.cos(p.getY(i) * 14)) > 0.2; c.set(s ? 0x7e4a2c : 0xd8c3a0); col.set([c.r, c.g, c.b], i * 3); }
  cone.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.add(new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })));
  for (let k = 0; k < 9; k++) { const o = (k - 4) * 0.05; g.add(new THREE.Mesh(limb([[1.45, o, 0], [1.85, o * 1.7, 0.05], [2.1 + (k % 2) * 0.15, o * 2.4 - 0.08, 0]], [0.045, 0.03, 0.008], 5), matte(0xa8705c, 0.6))); }
  return g;
}
export function mosasaur(): THREE.Group {
  const g = new THREE.Group(), m = matte(0x31474d, 0.55);
  g.add(new THREE.Mesh(limb([[5.2, 0.1, 0], [4.3, 0.18, 0], [3.2, 0.2, 0], [1.4, 0.1, 0], [-0.8, 0, 0], [-3, 0.15, 0.2], [-5, 0.35, 0.1], [-6.6, 0.1, -0.2]], [0.07, 0.36, 0.46, 0.82, 0.72, 0.42, 0.22, 0.03], 14, 0.85), m));
  const fl = (x: number, z: number, s: number) => { const f = new THREE.Mesh(paddle(1.5 * s, 0.6 * s), m); f.position.set(x, -0.3, z * 0.5); f.rotation.set(0.5 * z, z * 2.1, -0.5); g.add(f); };
  fl(2.4, 1, 1); fl(2.4, -1, 1); fl(-1.6, 1, 0.75); fl(-1.6, -1, 0.75);
  const tail = new THREE.Mesh(paddle(1.7, 0.9), m); tail.position.set(-5.4, 0.2, 0); tail.rotation.z = Math.PI + 0.5; g.add(tail);
  return g;
}
export function plesiosaur(): THREE.Group {
  const g = new THREE.Group(), m = matte(0x3a4d50, 0.6);
  g.add(new THREE.Mesh(limb([[5.4, 1.5, 0], [4.9, 1.55, 0], [4.2, 1.2, 0], [2.6, 0.45, 0], [1.4, 0.1, 0], [-0.4, 0, 0], [-2, 0, 0], [-3.4, 0.05, 0]], [0.05, 0.24, 0.17, 0.24, 0.6, 0.95, 0.5, 0.04], 14, 0.9), m));
  for (const z of [-1, 1]) for (const x of [1, -1.1]) { const f = new THREE.Mesh(paddle(2, 0.55), m); f.position.set(x, -0.3, z * 0.6); f.rotation.set(0.35 * z, z * 1.9, z * 0.35 * Math.sign(x)); g.add(f); }
  return g;
}
export function fishGeometry(): THREE.BufferGeometry {
  const body = limb([[0.5, 0, 0], [0.25, 0.01, 0], [-0.1, 0, 0], [-0.42, 0, 0]], [0.02, 0.13, 0.15, 0.03], 8, 0.45);
  const tail = new THREE.Shape(); tail.moveTo(-0.38, 0); tail.lineTo(-0.66, 0.2); tail.lineTo(-0.56, 0); tail.lineTo(-0.66, -0.2);
  return merge([body, new THREE.ShapeGeometry(tail)]);
}
export function trilobite(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], head = new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI, 0, Math.PI / 2); head.rotateY(Math.PI / 2 - Math.PI); head.scale(0.8, 0.42, 1.05); parts.push(head);
  for (let i = 0; i < 11; i++) { const w = 1 - i * 0.062; const lobe = new THREE.SphereGeometry(0.16, 8, 6); lobe.scale(0.42, 0.75, 0.9 * w); lobe.translate(0.08 + i * 0.1, 0.03, 0); parts.push(lobe); for (const s of [-1, 1]) { const rib = new THREE.SphereGeometry(0.2, 8, 5); rib.scale(0.24, 0.32, 1.05 * w); rib.rotateY(-s * 0.25); rib.translate(0.1 + i * 0.1, 0, s * 0.22 * w); parts.push(rib); } }
  const tail = new THREE.SphereGeometry(0.2, 10, 6); tail.scale(0.9, 0.4, 0.8); tail.translate(1.22, 0, 0); parts.push(tail);
  return merge(parts);
}
export function crinoid(seed: number): THREE.BufferGeometry {
  const r = random(seed), h = 1.6 + r() * 1.6, bend = (r() - 0.3) * 0.7, parts = [limb([[0, 0, 0], [bend * 0.2, h * 0.5, 0], [bend, h, 0]], [0.045, 0.035, 0.05], 6)];
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, o = 0.5 + r() * 0.12; parts.push(limb([[bend, h, 0], [bend + Math.cos(a) * 0.2, h + 0.22, Math.sin(a) * 0.2], [bend + Math.cos(a) * o + 0.1, h + 0.75, Math.sin(a) * o]], [0.05, 0.05, 0.012], 5)); }
  return merge(parts);
}
export function coral(seed: number, horn = false): THREE.BufferGeometry {
  const r = random(seed), parts: THREE.BufferGeometry[] = [];
  if (horn) { for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = r() * 0.4; parts.push(limb([[Math.cos(a) * d, 0, Math.sin(a) * d], [Math.cos(a) * (d + 0.08), 0.3, Math.sin(a) * (d + 0.08)], [Math.cos(a) * (d + 0.25), 0.62 + r() * 0.2, Math.sin(a) * (d + 0.25)]], [0.03, 0.13, 0.2], 10)); } return merge(parts); }
  const grow = (p: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, n: number) => { const e = p.clone().addScaledVector(dir, len); parts.push(limb([p.toArray(), p.clone().lerp(e, 0.5).toArray(), e.toArray()] as [number, number, number][], [w, w * 0.9, w * 0.72], 6)); if (n) for (let i = 0; i < 3; i++) grow(e, dir.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.3, r() - 0.5).multiplyScalar(1.3)).normalize(), len * 0.72, w * 0.74, n - 1); };
  for (let i = 0; i < 4; i++) grow(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.4), new THREE.Vector3(r() - 0.5, 1.2, r() - 0.5).normalize(), 0.42, 0.1, 2);
  return merge(parts);
}

/** Side view of an animal, cut out and rounded like a museum figure. */
function figure(draw: (s: THREE.Shape) => void, depth: number, bevel: number): THREE.BufferGeometry {
  const s = new THREE.Shape(); draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel * 0.5, bevelThickness: bevel, bevelSegments: 5, curveSegments: 14 }); g.translate(0, 0, -depth / 2);
  return g;
}
/** Long hair: streaks that fall down the body and catch the light. */
function hair(color: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vH; ${noise3}
float strand(vec3 p){ float x = p.x + p.z*.7; return fb(vec2(x*13.+fb(p.xy*2.)*2., p.y*2.2+p.z))*.65 + ns(vec2(x*46.+fb(p.xy*3.)*3., p.y*4.))*.35; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat st = strand(vH); diffuseColor.rgb *= .42 + 1.25*st; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.25,.12), smoothstep(.55,.8,st)*.45);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float e=.015; vec3 dn = vec3(strand(vH+vec3(e,0.,0.))-st, strand(vH+vec3(0.,e,0.))-st, 0.)/e*.05; normal = normalize(normal - (viewMatrix*vec4(dn,0.)).xyz); }');
  };
  m.customProgramCacheKey = () => 'hair';
  return m;
}
export function mammoth(): THREE.Group {
  const g = new THREE.Group(), fur = hair(0x7a5234), dark = hair(0x553724);
  g.add(new THREE.Mesh(figure(s => { s.moveTo(-1.45, 1.05); s.bezierCurveTo(-1.62, 1.75, -1.3, 2.15, -0.7, 2.35); s.bezierCurveTo(-0.1, 2.6, 0.5, 2.95, 0.85, 2.85); s.bezierCurveTo(1.0, 2.8, 1.02, 2.62, 1.12, 2.62); s.bezierCurveTo(1.25, 3.15, 1.75, 3.12, 1.85, 2.6); s.bezierCurveTo(1.95, 2.2, 1.95, 1.9, 1.72, 1.65); s.bezierCurveTo(1.4, 1.45, 1.1, 1.2, 0.95, 0.78); s.bezierCurveTo(0.3, 0.62, -0.7, 0.62, -1.45, 1.05); }, 0.5, 0.4), fur));
  for (const [x, z, m] of [[-1.05, 0.42, fur], [-0.9, -0.42, dark], [0.62, 0.42, fur], [0.8, -0.42, dark]] as const) g.add(new THREE.Mesh(limb([[x, 1.4, z], [x + 0.03, 0.7, z], [x, 0, z]], [0.4, 0.27, 0.25], 10), m));
  g.add(new THREE.Mesh(limb([[1.72, 2.25, 0], [2.02, 1.5, 0], [2.0, 0.75, 0], [2.22, 0.32, 0], [2.42, 0.42, 0]], [0.3, 0.2, 0.14, 0.1, 0.07], 10), fur));
  for (const z of [-1, 1]) g.add(new THREE.Mesh(limb([[1.72, 1.75, z * 0.26], [2.15, 1.15, z * 0.5], [2.85, 0.95, z * 0.55], [3.3, 1.5, z * 0.35], [3.15, 1.95, z * 0.15]], [0.11, 0.105, 0.09, 0.06, 0.015], 8), matte(0xe6dac0, 0.4)));
  const skirt = new THREE.Shape(); skirt.moveTo(-1.5, 1.5); for (let i = 0; i <= 26; i++) skirt.lineTo(-1.5 + i * 0.1, (i % 2 ? 0.42 : 0.66) + Math.sin(i * 1.7) * 0.06); skirt.lineTo(1.1, 1.5);
  for (const z of [-0.6, 0.6]) { const f = new THREE.Mesh(new THREE.ShapeGeometry(skirt), fur.clone()); (f.material as THREE.Material).side = THREE.DoubleSide; f.position.z = z; g.add(f); }
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), dark); ear.scale.set(0.8, 1.2, 0.4); ear.position.set(1.18, 2.35, 0.62); g.add(ear);
  g.add(new THREE.Mesh(limb([[-1.55, 1.8, 0], [-1.72, 1.4, 0], [-1.7, 0.95, 0]], [0.08, 0.05, 0.06], 6), dark));
  g.traverse(o => { o.castShadow = true; });
  return g;
}
export function sauropod(): THREE.Group {
  const g = new THREE.Group(), m = matte(0x5b5645, 0.95);
  g.add(new THREE.Mesh(limb([[6.6, 5.6, 0], [6.1, 5.75, 0], [5.4, 5.3, 0], [3.8, 3.9, 0], [2.2, 2.75, 0], [0.4, 2.55, 0], [-1.5, 2.45, 0], [-3.6, 2.1, 0.1], [-6.4, 1.35, 0.4], [-8.6, 1.1, 0.2]], [0.08, 0.28, 0.24, 0.4, 0.95, 1.3, 1.0, 0.5, 0.18, 0.02], 14, 0.85), m));
  for (const [x, z] of [[1.5, 0.7], [1.8, -0.7], [-1.2, 0.7], [-0.9, -0.7]]) g.add(new THREE.Mesh(limb([[x, 2.4, z], [x + 0.05, 1.2, z], [x, 0, z]], [0.55, 0.34, 0.36], 10), m));
  return g;
}
export function griffinfly(): THREE.Group {
  const g = new THREE.Group(); g.add(new THREE.Mesh(limb([[0.35, 0, 0], [0.2, 0, 0], [-0.1, 0, 0], [-0.9, -0.03, 0]], [0.07, 0.11, 0.06, 0.02], 8), matte(0x4d3a22, 0.4)));
  const w = new THREE.MeshStandardMaterial({ color: 0xe9e2c8, transparent: true, opacity: 0.42, roughness: 0.2, side: THREE.DoubleSide });
  for (const z of [-1, 1]) for (const x of [0.16, -0.04]) { const s = new THREE.Shape(); s.ellipse(0.56, 0, 0.58, 0.12, 0, 6.3); const f = new THREE.Mesh(new THREE.ShapeGeometry(s, 16), w); f.rotation.set(-Math.PI / 2, 0, z * (Math.PI / 2) + (x < 0 ? -0.18 : 0.1) * z); f.position.x = x; f.name = z > 0 ? 'wl' : 'wr'; g.add(f); }
  return g;
}

/* ---------- plants ---------- */
const leafMat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide });

function frond(len: number, w: number, droop: number, pairs: number): THREE.BufferGeometry {
  const pos: number[] = [], at = (t: number) => [t * len * (1 - droop * t * 0.3), Math.sin(t * 1.9) * len * 0.34 - t * t * droop * len * 0.62];
  for (let i = 1; i <= pairs; i++) {
    const t = i / pairs, [x, y] = at(t), [x0, y0] = at(t - 0.75 / pairs), l = w * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.9 + 0.1);
    for (const s of [-1, 1]) pos.push(x0, y0, 0, x, y, 0, x + l * 0.42, y - l * 0.18, s * l);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.computeVertexNormals();
  return g;
}
export function fern(seed: number, n = 9, len = 1.3): THREE.BufferGeometry {
  const r = random(seed); return merge(Array.from({ length: n }, (_, i) => { const f = frond(len * (0.7 + r() * 0.5), 0.26 * len, 0.7 + r() * 0.5, 15); f.rotateY(i / n * 6.28 + r() * 0.5); return f; }));
}
export function crown(n: number, len: number, w: number, droop: number, seed: number, up = 0): THREE.BufferGeometry {
  const r = random(seed); return merge(Array.from({ length: n }, (_, i) => { const f = frond(len * (0.8 + r() * 0.4), w, droop, 12); f.rotateZ(up * r()); f.rotateY(i * 2.4); return f; }));
}
export function horsetail(h: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(h * 0.012, h * 0.03, h, 8).translate(0, h / 2, 0)];
  for (let k = 3; k < 13; k++) { const y = h * k / 13, l = h * 0.17 * (1 - k / 16); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + k; const b = new THREE.BoxGeometry(l, 0.02, 0.03); b.translate(l / 2, 0, 0); b.rotateZ(0.5); b.rotateY(a); b.translate(0, y, 0); parts.push(b); } }
  return merge(parts);
}
export function conifer(h: number, seed: number): THREE.BufferGeometry {
  const r = random(seed), parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(h * 0.004, h * 0.022, h, 7).translate(0, h / 2, 0)];
  for (let k = 0; k < 24; k++) { const t = 0.12 + k / 24 * 0.87, l = h * 0.23 * Math.pow(1.03 - t, 0.85); for (let i = 0; i < 9; i++) { const f = frond(l * (0.7 + r() * 0.5), l * 0.3, 1 + r() * 0.5, 7); f.rotateX((r() - 0.5) * 0.7); f.rotateY(i / 9 * 6.28 + k * 1.3 + r() * 0.5); f.translate(0, h * t, 0); parts.push(f); } }
  return merge(parts);
}
export function broadleaf(h: number, seed: number): { wood: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {
  const r = random(seed), wood = [limb([[0, 0, 0], [0.1 * h * (r() - 0.5), h * 0.3, 0], [0, h * 0.62, 0]], [h * 0.035, h * 0.025, h * 0.012], 8)], pos: number[] = [];
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let k = 0; k < 9; k++) {
    const an = k * 2.4, c = new THREE.Vector3(Math.cos(an) * h * 0.2 * (0.4 + r() * 0.8), h * (0.52 + r() * 0.36), Math.sin(an) * h * 0.2 * (0.4 + r() * 0.8)), rad = h * (0.12 + r() * 0.07);
    wood.push(limb([[0, h * 0.36, 0], [c.x * 0.5, (h * 0.4 + c.y) / 2, c.z * 0.5], c.toArray() as [number, number, number]], [h * 0.013, h * 0.009, h * 0.003], 5));
    for (let i = 0; i < 330; i++) {
      v.set(r() - 0.5, r() - 0.42, r() - 0.5).normalize().multiplyScalar(rad * (0.45 + Math.sqrt(r()) * 0.62)); v.y *= 0.72; v.add(c);
      a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(h * 0.016); b.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(h * 0.016);
      pos.push(v.x, v.y, v.z, v.x + a.x, v.y + a.y, v.z + a.z, v.x + b.x, v.y + b.y, v.z + b.z);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return { wood: merge(wood), leaves: g };
}
export function tuft(seed: number, n = 16, h = 0.5): THREE.BufferGeometry {
  const r = random(seed), pos: number[] = [];
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = r() * 0.14, l = h * (0.6 + r() * 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.018; const lx = x + Math.cos(a) * l * 0.4, lz = z + Math.sin(a) * l * 0.4; pos.push(x - w, 0, z, x + w, 0, z, x + (lx - x) * 0.4 + w * 0.6, l * 0.65, z + (lz - z) * 0.4, x - w, 0, z, x + (lx - x) * 0.4 + w * 0.6, l * 0.65, z + (lz - z) * 0.4, lx, l, lz); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

type Spot = { p: [number, number, number]; s: number; r: number; tint: number };
export function spread(n: number, seed: number, x: number, z: [number, number], size: [number, number], height: (x: number, z: number) => number, ok: (x: number, z: number) => boolean = () => true): Spot[] {
  const r = random(seed), out: Spot[] = [];
  for (let i = 0; i < n * 5 && out.length < n; i++) { const pz = z[0] + (z[1] - z[0]) * Math.pow(r(), 1.3), px = (r() - 0.5) * 2 * (x - pz * 0.75); if (ok(px, pz)) out.push({ p: [px, height(px, pz), pz], s: size[0] + r() * (size[1] - size[0]), r: r() * 6.28, tint: 0.7 + r() * 0.5 }); }
  return out;
}
export function plant(scene: THREE.Object3D, geo: THREE.BufferGeometry, color: number, spots: Spot[]) { if (spots.length) scene.add(instances(geo, leafMat(color), spots)); }

/** Scale trees: bare poles with a diamond-patterned bark and a tuft on top. */
export function scaleTrees(scene: THREE.Object3D, spots: Spot[]) {
  const trunk = limb([[0, 0, 0], [0.05, 3, 0], [0, 8, 0], [0.15, 15, 0]], [0.75, 0.42, 0.34, 0.2], 14), p = trunk.attributes.position, col = new Float32Array(p.count * 3);
  const { n } = jsNoise(4);
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 0.62 + 0.38 * n(a * 3, p.getY(i)); col.set([k, k, k], i * 3); }
  trunk.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const bark = new THREE.MeshStandardMaterial({ color: 0x5d5644, roughness: 0.95, vertexColors: true });
  bark.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float a = atan(vB.z,vB.x)*2.5465; vec2 d = vec2(a, vB.y*2.4); float k = abs(fract(d.x+d.y)-.5)+abs(fract(d.x-d.y)-.5); diffuseColor.rgb *= mix(.45,1.15,smoothstep(.12,.5,k)); }');
  };
  scene.add(instances(trunk, bark, spots));
  scene.add(instances(crown(26, 3.4, 0.42, 1.1, 3, 0.7).translate(0.15, 14.6, 0), leafMat(0x4d6233), spots));
}
export { leafMat, matte };
