import * as THREE from 'three';
import type { Layer } from '@/lib/engine/types';
import type { Baked } from './bake';
import { looks } from './materials';
import { stonesFor } from './stones';
import { TILE } from './wall';

/** Rock wrapped round a cylinder: a drilled core seen from outside, or a hole seen from inside. */
export interface RoundOptions { radius: (angle: number, y: number) => number; size: number; inside: boolean; seam: (angle: number, i: number) => number; around?: number }

export function rockMaterial(l: Layer, baked: Baked): THREE.MeshStandardMaterial {
  const look = looks[l.rock], m = new THREE.MeshStandardMaterial({
    map: baked.map, normalMap: baked.normalMap, roughnessMap: baked.reliefMap, metalnessMap: baked.reliefMap, roughness: 1, metalness: look.family === 'iron' ? 0.85 : 0,
    emissiveMap: baked.glowMap, emissive: baked.glowMap ? new THREE.Color(look.glowColor) : new THREE.Color(0), emissiveIntensity: baked.glowMap ? 4 : 0,
  });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb, vec3(2.2));'); };
  m.customProgramCacheKey = () => 'round';
  return m;
}

export function roundLayer(l: Layer, i: number, baked: Baked, top: number, height: number, o: RoundOptions, detail: number): THREE.Group {
  const cols = 140, rows = Math.max(6, Math.round(height * 9)), pos: number[] = [], uv: number[] = [], idx: number[] = [], group = new THREE.Group(), side = o.inside ? -1 : 1;
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    // The texture's join goes where nobody looks: behind you in a hole, at the back of a core.
    const a = (c / cols * 2 - (o.inside ? 1 : 0)) * Math.PI, t = r / rows, y = -top - height * t + o.seam(a, i) * (1 - t) + o.seam(a, i + 1) * t, k = o.radius(a, y);
    pos.push(Math.sin(a) * k, y, -Math.cos(a) * k); uv.push(side * a * o.size / TILE + i * 0.37, y / TILE + i * 0.61);
    if (r < rows && c < cols) { const p = r * (cols + 1) + c, q = p + cols + 1; if (o.inside) idx.push(p, q, p + 1, q, q + 1, p + 1); else idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const face = new THREE.Mesh(g, rockMaterial(l, baked)); face.receiveShadow = true; group.add(face);
  const kind = looks[l.rock].stones;
  if (kind) for (const mesh of stonesFor(kind, Math.PI * 2 * o.size, height, i * 97 + 11, detail)) {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), spin = new THREE.Quaternion(), axis = new THREE.Vector3(0, 1, 0);
    for (let n = 0; n < mesh.count; n++) {
      mesh.getMatrixAt(n, m); m.decompose(p, q, s); const a = p.x / o.size, y = p.y - top, k = o.radius(a, y) + side * (p.z - s.z * 0.15);
      if (!o.inside) s.z *= 0.5;
      m.compose(p.set(Math.sin(a) * k, y, -Math.cos(a) * k), spin.setFromAxisAngle(axis, -a).multiply(q), s); mesh.setMatrixAt(n, m);
    }
    mesh.frustumCulled = false; group.add(mesh);
  }
  return group;
}
