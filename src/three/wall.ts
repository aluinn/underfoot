import * as THREE from 'three';
import type { Layer } from '@/lib/engine/types';
import type { Baked } from './bake';
import { looks } from './materials';
import { stonesFor } from './stones';

/** What a rock's edge meets: open air, or another rock with a sharp or blurred line. */
export type Edge = { open: boolean; blur: number };

export interface Wall { group: THREE.Group; uniforms: Record<string, THREE.IUniform>; dispose(): void }

export const TILE = 8;

/** One stretch of cut rock, from y = 0 down to -height. */
export function makeWall(layer: Layer, baked: Baked, width: number, height: number, top: Edge, base: Edge, seed: number, detail: number): Wall {
  const look = looks[layer.rock], group = new THREE.Group();
  const uniforms: Record<string, THREE.IUniform> = {
    uTop: { value: new THREE.Vector2(0, top.open ? 0 : top.blur) }, uBase: { value: new THREE.Vector2(-height, base.open ? 0 : base.blur) },
    uOpen: { value: new THREE.Vector2(top.open ? 1 : 0, base.open ? 1 : 0) }, uTime: { value: 0 }, uSeed: { value: seed * 1.37 }, uFlow: { value: look.family === 'flow' ? 1 : 0 },
  };
  const mat = new THREE.MeshStandardMaterial({
    map: baked.map, normalMap: baked.normalMap, roughnessMap: baked.reliefMap, metalnessMap: baked.reliefMap, aoMap: baked.reliefMap,
    displacementMap: baked.reliefMap, displacementScale: look.relief, displacementBias: -look.relief * 0.6,
    roughness: 1, metalness: look.family === 'iron' ? 0.85 : 0, aoMapIntensity: 0.9, transparent: true, depthFunc: THREE.AlwaysDepth,
    emissiveMap: baked.glowMap, emissive: baked.glowMap ? new THREE.Color(look.glowColor) : new THREE.Color(0), emissiveIntensity: baked.glowMap ? 4 : 0,
  });
  mat.normalScale.set(1.15, 1.15);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vP; uniform vec2 uTop, uBase, uOpen; uniform float uTime, uSeed, uFlow;
float e1(float n){ return fract(sin(n)*43758.5453); }
float en(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float k=i.x+i.y*57.; return mix(mix(e1(k),e1(k+1.),f.x),mix(e1(k+57.),e1(k+58.),f.x),f.y); }
float rag(vec2 p){ return en(p*1.1)*.5+en(p*2.9+7.)*.28+en(p*8.+3.)*.15+en(p*21.)*.07-.5; }`)
      .replace('#include <map_fragment>', `
vec2 wob = uFlow*vec2(sin(vP.y*.7+uTime*.23), cos(vP.x*.6+uTime*.19))*.05;
vec4 rk = texture2D(map, vMapUv + wob + uFlow*vec2(uTime*.006,0.)); vec3 fineRk = texture2D(map, vMapUv*3.73+.31).rgb;
diffuseColor.rgb *= pow(rk.rgb, vec3(2.2)) * mix(vec3(1.), pow(fineRk,vec3(2.2))/max(vec3(.03), pow(texture2D(map, vMapUv, 6.).rgb, vec3(2.2))), .28);
{ float r = rag(vP+uSeed);
  float dt = uTop.x - vP.y, db = vP.y - uBase.x;
  // open edges break off raggedly; meeting edges blur as we get less sure of them
  float at = uOpen.x>.5 ? smoothstep(0.,.035, dt + r*.34 -.1) : smoothstep(-uTop.y, uTop.y+.001, dt + r*(.12+uTop.y*1.6));
  float ab = uOpen.y>.5 ? smoothstep(0.,.03, db + r*.95 -.42) : 1.;
  diffuseColor.a *= at*ab; if(diffuseColor.a < .004) discard;
  if(uOpen.y>.5) diffuseColor.rgb *= mix(.3, 1., smoothstep(.35, 1.9, db + r*.6)); }`)
      .replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
 vec3 gl = texture2D(emissiveMap, vEmissiveMapUv + wob*1.6 + uFlow*vec2(uTime*.011,uTime*.004)).rgb; totalEmissiveRadiance *= gl*(.8+.2*sin(uTime*.6+vP.x*.4+vP.y*.3));
#endif`)
      .replace('float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;', 'float ambientOcclusion = smoothstep(.1,.62, texture2D( aoMap, vAoMapUv ).r);');
  };
  // Every wall shares one compiled program.
  mat.customProgramCacheKey = () => 'wall';

  const over = top.open ? 0.3 : top.blur * 2 + 0.4, under = base.open ? 0 : base.blur * 2 + 0.6, h = height + over + under;
  const geo = new THREE.PlaneGeometry(width, h, Math.round(width / 0.11), Math.min(260, Math.round(h / 0.11)));
  geo.translate(0, (over - height - under) / 2, 0);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / TILE + seed * 0.37, pos.getY(i) / TILE + seed * 0.61);
  const face = new THREE.Mesh(geo, mat);
  face.receiveShadow = true;
  // Newer rock is drawn over older rock, so its blurred base fades onto what lies below.
  face.renderOrder = 0;
  group.add(face);
  const stones = look.stones ? stonesFor(look.stones, width, height, seed * 97 + 11, detail) : [];
  stones.forEach(s => { s.renderOrder = 2; group.add(s); });

  if (base.open) {
    // The underside of the rock overhead, seen from the world below.
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(width, 2.6, 1, 1), new THREE.MeshBasicMaterial({ color: 0x050404 }));
    roof.rotation.x = Math.PI / 2; roof.position.set(0, -height + 0.42, -1.32);
    group.add(roof);
  }
  return { group, uniforms, dispose() { geo.dispose(); mat.dispose(); stones.forEach(s => s.dispose()); } };
}
