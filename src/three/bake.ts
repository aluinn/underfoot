import * as THREE from 'three';
import type { Rock } from '@/lib/engine/types';
import { familySource, looks, type Look } from './materials';
import { noise } from './noise.glsl';

export interface Baked { map: THREE.Texture; normalMap: THREE.Texture; reliefMap: THREE.Texture; glowMap: THREE.Texture | null; dispose(): void }

const vert = `void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const frag = (look: Look) => /* glsl */ `
precision highp float;
varying vec2 vUv; uniform vec3 uA, uB, uC; uniform float uD, uGlow, uTexel, uRelief; uniform int uPass;
${noise}
void rock(vec2 p, out vec3 c, out float h, out float r, out float m, out float g){
  m = 0.; g = 0.;
  ${familySource(look.family)}
}
void main(){
  vec3 c; float h, r, m, g; vec2 p = vUv*8.;
  rock(p, c, h, r, m, g);
  if(uPass == 0) { gl_FragColor = vec4(pow(clamp(c,0.,1.), vec3(1./2.2)), 1.); return; }
  if(uPass == 2) { gl_FragColor = vec4(clamp(h,0.,1.), clamp(r,.05,1.), m, 1.); return; }
  if(uPass == 3) { gl_FragColor = vec4(vec3(clamp(g/4.,0.,1.)), 1.); return; }
  vec3 c2; float hx, hy, a, b, d; float e = uTexel*8.;
  rock(mod(p+vec2(e,0.),8.), c2, hx, a, b, d); rock(mod(p+vec2(0.,e),8.), c2, hy, a, b, d);
  vec3 n = normalize(vec3((h-hx)/e*uRelief, (h-hy)/e*uRelief, 1.));
  gl_FragColor = vec4(n*.5+.5, 1.);
}`;

/** Draws a rock's surface once into textures, so the wall itself is cheap to shade. */
export function bakeRock(renderer: THREE.WebGLRenderer, rock: Rock, size: number): Baked {
  const look = looks[rock];
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; ${vert}`, fragmentShader: frag(look), depthTest: false, depthWrite: false,
    uniforms: {
      uA: { value: new THREE.Color(look.a) }, uB: { value: new THREE.Color(look.b) }, uC: { value: new THREE.Color(look.c) },
      uD: { value: look.d ?? 1 }, uGlow: { value: look.glow ?? 0 }, uTexel: { value: 1 / size }, uRelief: { value: look.relief * 0.8 }, uPass: { value: 0 },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(), cam = new THREE.Camera();
  quad.frustumCulled = false; scene.add(quad);
  const before = renderer.getRenderTarget(), tone = renderer.toneMapping, auto = renderer.autoClear;
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  const targets: THREE.WebGLRenderTarget[] = [];
  const pass = (n: number, srgb: boolean, s = size) => {
    const t = new THREE.WebGLRenderTarget(s, s, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false, anisotropy: 4 });
    // The shader writes sRGB itself; tell Three to decode it when sampling.
    if (srgb) { mat.userData.srgb = true; }
    mat.uniforms.uPass.value = n; mat.uniforms.uTexel.value = 1 / s;
    renderer.setRenderTarget(t); renderer.render(scene, cam); targets.push(t);
    return t.texture;
  };
  const map = pass(0, true), normalMap = pass(1, false), reliefMap = pass(2, false);
  const glowMap = look.glow ? pass(3, false, size / 2) : null;
  renderer.setRenderTarget(before); renderer.toneMapping = tone; renderer.autoClear = auto;
  mat.dispose(); quad.geometry.dispose();
  return { map, normalMap, reliefMap, glowMap, dispose: () => targets.forEach(t => t.dispose()) };
}
