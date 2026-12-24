/** Noise that tiles: every function takes the period it must repeat at. */
export const noise = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.7)); }
float vn(vec2 p, vec2 per){
  vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  float a = h21(mod(i,per)), b = h21(mod(i+vec2(1,0),per)), c = h21(mod(i+vec2(0,1),per)), d = h21(mod(i+vec2(1,1),per));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float fbm(vec2 p, vec2 per, int oct){
  float s = 0., a = .5, t = 0.;
  for(int i=0;i<8;i++){ if(i>=oct) break; s += a*vn(p,per); t += a; p *= 2.; per *= 2.; p += 3.; a *= .5; }
  return s/t;
}
// F1, F2 and a random id for the nearest cell
vec3 vor(vec2 p, vec2 per, float jit){
  vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g = vec2(x,y), c = mod(i+g, per), o = mix(vec2(.5), h22(c), jit);
    float d = length(g+o-f);
    if(d<d1){ d2=d1; d1=d; id=h21(c+7.); } else if(d<d2) d2=d;
  }
  return vec3(d1,d2,id);
}
float crack(vec3 v, float w){ return smoothstep(0., w, v.y-v.x); }
`;
