import * as THREE from 'three';

export const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const wave = (v: THREE.Vector3, f: number, s: number) => Math.sin(v.x * f + s) * Math.cos(v.y * f * 1.13 + s * 2.1) + Math.sin(v.z * f * 0.93 + s * 3.7) * Math.cos(v.x * f * 0.7 - s);

type Shape = 'pebble' | 'nodule' | 'angular' | 'brick';
const cache = new Map<string, THREE.BufferGeometry>();

export function stoneGeometry(shape: Shape, seed: number, detail = 3): THREE.BufferGeometry {
  const k = `${shape}${seed}${detail}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const g = shape === 'brick' ? new THREE.BoxGeometry(1.7, 0.62, 0.9, 6, 3, 4) : new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, v = new THREE.Vector3(), rnd = random(seed * 991 + 7);
  const cuts = Array.from({ length: shape === 'angular' ? 9 : 2 }, () => ({ n: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), d: shape === 'angular' ? 0.55 + rnd() * 0.25 : 0.8 + rnd() * 0.15 }));
  const s = 1 + rnd() * 6;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (shape === 'brick') { v.addScaledVector(v, wave(v, 5, s) * 0.012); p.setXYZ(i, v.x, v.y, v.z); continue; }
    const dir = v.clone();
    // Flint grows as knobbly lumps; river pebbles are worn smooth.
    if (shape === 'nodule') v.multiplyScalar(1 + wave(dir, 1.9, s) * 0.2 + wave(dir, 3.7, s + 2) * 0.1 + wave(dir, 8, s) * 0.02);
    else if (shape === 'pebble') v.multiplyScalar(1 + wave(dir, 1.3, s) * 0.09 + wave(dir, 3, s) * 0.03);
    for (const c of cuts) { const over = v.dot(c.n) - c.d; if (over > 0) v.addScaledVector(c.n, -over * (shape === 'angular' ? 0.96 : 0.6)); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // Icosahedra repeat corners, so blend normals by position to keep stones smooth.
  const sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  g.computeVertexNormals();
  if (shape !== 'brick') {
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const kk = key(i), a = sum.get(kk) ?? new THREE.Vector3(); a.add(v.fromBufferAttribute(n, i)); sum.set(kk, a); }
    for (let i = 0; i < p.count; i++) { const a = sum.get(key(i))!; const l = 1 / a.length(); n.setXYZ(i, a.x * l, a.y * l, a.z * l); }
  }
  cache.set(k, g);
  return g;
}

/** Stone skin: a pale rind over a dark glassy heart, and fine speckle. */
export function stoneMaterial(rind: number, rindAmount: number, rough: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uRind = { value: new THREE.Color(rind) }; s.uniforms.uAmount = { value: rindAmount };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying float vS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vS = fract(instanceMatrix[3].x*3.17+instanceMatrix[3].y*1.31);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO; varying float vS; uniform vec3 uRind; uniform float uAmount; float rindK;
float hh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q = vO*2.1+vS*40.; float a = n3(q)*.6+n3(q*2.7)*.3+n3(q*7.)*.1;
  rindK = smoothstep(1.-uAmount-.09, 1.-uAmount+.09, a*.9+vS*.22);
  diffuseColor.rgb = mix(diffuseColor.rgb*(.72+.56*n3(q*5.)), uRind*(.8+.3*n3(q*9.)), rindK); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .92, rindK);');
  };
  return m;
}

interface Spec { shape: Shape; colors: number[]; rind: number; amount: number; rough: number }
const specs: Record<string, Spec> = {
  flint: { shape: 'nodule', colors: [0x1c1d20, 0x2b2a2a, 0x15171b, 0x38332e], rind: 0xe9e4d6, amount: 0.42, rough: 0.28 },
  gravel: { shape: 'pebble', colors: [0xa8641f, 0xc98a3c, 0x8b4d1c, 0xd9b47a, 0x6f655a, 0x3a3532, 0xb7a68c, 0x9c3f22, 0xd8cdb8], rind: 0xd9c6a0, amount: 0.3, rough: 0.5 },
  clasts: { shape: 'pebble', colors: [0xb48a70, 0x8c6a5a, 0xd0b7a0, 0x6d4a42, 0xa3a099], rind: 0xcdb9a5, amount: 0.25, rough: 0.7 },
  boulders: { shape: 'angular', colors: [0x6c6a66, 0x8b857b, 0x4a4a4c, 0x9b8a76, 0x74584c], rind: 0xb0a99c, amount: 0.25, rough: 0.8 },
  bricks: { shape: 'brick', colors: [0x9d3f27, 0xb2583a, 0x7f3220, 0xa7674b], rind: 0xb9ad9b, amount: 0.3, rough: 0.9 },
  rubble: { shape: 'angular', colors: [0x9a958c, 0x77716a, 0xb8b0a2, 0x5d574f], rind: 0xc9c2b4, amount: 0.3, rough: 0.9 },
};
const materials = new Map<string, THREE.MeshStandardMaterial>();

function scatter(kind: keyof typeof specs, places: { x: number; y: number; z: number; s: THREE.Vector3; r: THREE.Euler }[], seed: number, detail: number): THREE.InstancedMesh[] {
  const spec = specs[kind], rnd = random(seed);
  const mat = materials.get(kind) ?? stoneMaterial(spec.rind, spec.amount, spec.rough);
  materials.set(kind, mat);
  const groups = [0, 1, 2, 3].map(v => ({ g: stoneGeometry(spec.shape, v + 1, detail), at: places.filter((_, i) => i % 4 === v) }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  return groups.filter(g => g.at.length).map(({ g, at }) => {
    const mesh = new THREE.InstancedMesh(g, mat, at.length);
    at.forEach((p, i) => {
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromEuler(p.r), p.s));
      mesh.setColorAt(i, c.set(spec.colors[Math.floor(rnd() * spec.colors.length)]).multiplyScalar(0.75 + rnd() * 0.5));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

/** Sets real stones into a wall `w` wide, from y = 0 down to -h. */
export function stonesFor(kind: string, w: number, h: number, seed: number, detail: number): THREE.InstancedMesh[] {
  const rnd = random(seed), spin = () => new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
  const grid = (cell: number, keep: number, size: () => number, flat = 0.7, depth = 0.1, margin = 0.25) => {
    const out = [];
    for (let y = margin; y < h - margin; y += cell) for (let x = -w / 2; x < w / 2; x += cell) {
      if (rnd() > keep) continue;
      const s = size();
      out.push({ x: x + rnd() * cell, y: -(y + (rnd() - 0.5) * cell), z: (rnd() - 0.35) * depth, s: new THREE.Vector3(s, s * (flat + rnd() * (1 - flat)), s * (flat + rnd() * (1 - flat))), r: spin() });
    }
    return out;
  };
  if (kind === 'flint-bands') {
    const out = [];
    for (let y = 1.7; y < h - 0.8; y += 2.1 + rnd() * 1.1) {
      const dense = 0.35 + rnd() * 0.4;
      for (let x = -w / 2 - 0.5; x < w / 2 + 0.5;) {
        const s = 0.1 + rnd() * rnd() * 0.36;
        out.push({ x, y: -(y + (rnd() - 0.5) * 0.16), z: s * 0.05, s: new THREE.Vector3(s * (1.1 + rnd() * 0.9), s * (0.6 + rnd() * 0.3), s * 0.8), r: new THREE.Euler((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.4) });
        x += s * 1.6 + rnd() * (1.3 - dense);
      }
    }
    return scatter('flint', out, seed, detail);
  }
  if (kind === 'gravel') return [...scatter('gravel', grid(0.4, 0.94, () => 0.13 + rnd() * rnd() * 0.27, 0.62, 0.16), seed, detail), ...scatter('gravel', grid(0.24, 0.6, () => 0.05 + rnd() * 0.07, 0.7, 0.2), seed + 3, 1)];
  if (kind === 'clasts') return scatter('clasts', grid(0.52, 0.85, () => 0.12 + rnd() * 0.24, 0.75, 0.05), seed, detail);
  if (kind === 'boulders') return [...scatter('boulders', grid(1.5, 0.5, () => 0.2 + rnd() * rnd() * 0.62, 0.7, 0.1), seed, detail), ...scatter('boulders', grid(0.55, 0.45, () => 0.05 + rnd() * 0.1, 0.7, 0.1), seed + 5, 1)];
  if (kind === 'rubble') return [
    ...scatter('bricks', grid(1.1, 0.42, () => 0.26 + rnd() * 0.12, 0.95, 0.12).map(p => ({ ...p, r: new THREE.Euler((rnd() - 0.5) * 0.6, (rnd() - 0.5) * 1, (rnd() - 0.5) * 1.4) })), seed, detail),
    ...scatter('rubble', grid(0.6, 0.6, () => 0.07 + rnd() * 0.2, 0.7, 0.1), seed + 2, detail)];
  return [];
}
