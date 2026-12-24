import * as THREE from 'three'

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))

export function rng(seed) {
  let a = seed >>> 0
  const f = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.range = (lo, hi) => lo + (hi - lo) * f()
  f.pick = (arr) => arr[Math.floor(f() * arr.length)]
  return f
}

export const BULB_W = 1024

// Uniforms partagés par tous les matériaux : une seule mise à jour par image.
export const U = {
  uTime: { value: 0 },
  uFogC: { value: new THREE.Color(0x070b18) },
  uFogD: { value: 0.05 },
  uAmbT: { value: new THREE.Color(0x24345c) },
  uAmbB: { value: new THREE.Color(0x0a0d16) },
  uMoonDir: { value: new THREE.Vector3(0.45, 0.62, 0.64).normalize() },
  uMoonC: { value: new THREE.Color(0x000000) },
  uGuideP: { value: new THREE.Vector3() },
  uGuideC: { value: new THREE.Color(0, 0, 0) },
  uStarP: { value: new THREE.Vector3(0, 64, 0) },
  uStarC: { value: new THREE.Color(0, 0, 0) },
  uTreeGlow: { value: 0 },
  uBulbs: { value: null },
  uEnv: { value: null },
  uFocus: { value: 6 },
  uWind: { value: 1 },
  uJour: { value: 0 }, // 0 la nuit, 1 le matin de Noël
  uBrume: { value: 0 }, // brume rasante du matin
  uVue: { value: 0 }, // 1 quand on voit le sapin de dehors
  uLibre: { value: 0 }, // 1 depuis un poste d'observation : plus rien ne s'efface
}

export const GLSL = /* glsl */ `
uniform float uTime, uFogD, uTreeGlow, uWind, uJour, uBrume, uVue;
uniform vec3 uFogC, uAmbT, uAmbB, uMoonDir, uMoonC, uGuideP, uGuideC, uStarP, uStarC;
float hash1(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fogAmount(float d){ float k=d*uFogD; return 1.-exp(-k*k); }
vec3 withFog(vec3 c, float d){ return mix(c, uFogC, fogAmount(d)); }
vec3 ambient(vec3 n){ return mix(uAmbB, uAmbT, n.y*.5+.5); }
vec3 pointLight(vec3 p, vec3 n, vec3 lp, vec3 lc, float k, float wrap){
  vec3 l=lp-p; float d2=dot(l,l); l*=inversesqrt(d2+1e-4);
  return lc*max(0.,(dot(n,l)+wrap)/(1.+wrap))/(1.+k*d2);
}
vec3 baseLight(vec3 p, vec3 n, float wrap){
  vec3 c = ambient(n);
  c += uMoonC*max(0.,(dot(n,uMoonDir)+wrap)/(1.+wrap));
  c += pointLight(p,n,uGuideP,uGuideC,.16,wrap);
  c += pointLight(p,n,uStarP,uStarC,.012,wrap);
  return c;
}
`

export function material(opts) {
  const { uniforms = {}, vertex, fragment, ...rest } = opts
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...uniforms },
    vertexShader: vertex.replace('#include <kit>', GLSL),
    fragmentShader: fragment.replace('#include <kit>', GLSL),
    ...rest,
  })
}
