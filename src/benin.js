import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng, clamp, lerp, smooth, material } from './core.js'
import { samples, stations, distToSegment, PATH_LEN } from './path.js'
import { hill } from './world.js'
import { paint, propMaterial, bowGeometry } from './ornaments.js'

const V = (...a) => new THREE.Vector3(...a)
const PEAU = 0x5a2f1a, OR = 0xe8a934

// ---------- la main : une seule image pour l'empreinte et pour la main qui vole ----------
function handTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'
  x.beginPath(); x.ellipse(64, 82, 25, 28, 0, 0, 7); x.fill()
  for (const [a, b, d, e, w] of [[46, 68, 34, 30, 12], [58, 60, 53, 16, 13], [70, 60, 73, 15, 13], [82, 68, 92, 27, 11], [84, 92, 110, 66, 13]]) { x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t
}

// ---------- la jarre percée ----------
// Six trous autour de la panse ; uPlug passe de 0 (la lumière fuit) à 1 (une main bouche le trou).
export const MAINS = [0xf2c23a, 0xe04a2a, 0x2fb7b0, 0xd9559a, 0xc9d3e6, 0xffd98a]
const HOLES = [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * 6.283, y = i % 2 ? 0.3 : -0.22; return V(Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y)) })
export function buildJar() {
  const g = new THREE.Group(), hand = handTexture()
  const prof = [[0.001, -1], [0.4, -0.97], [0.74, -0.72], [0.96, -0.3], [1, 0.04], [0.9, 0.4], [0.66, 0.68], [0.5, 0.8], [0.5, 0.92], [0.66, 1.06], [0.63, 1.1], [0.46, 0.98], [0.42, 0.84], [0.42, 0.6]].map((a) => new THREE.Vector2(...a))
  const uni = { uHand: { value: hand }, uH: { value: HOLES }, uPlug: { value: new Float32Array(6) }, uMain: { value: MAINS.map((c) => new THREE.Color(c)) }, uK: { value: 1 } }
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), material({
    side: THREE.DoubleSide, uniforms: uni,
    vertex: `varying vec3 vO,vP,vN; void main(){ vO=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `varying vec3 vO,vP,vN; uniform sampler2D uHand; uniform vec3 uH[6]; uniform float uPlug[6]; uniform vec3 uMain[6]; uniform float uK;
      #include <kit>
      void main(){
        vec3 n=normalize(vN), v=normalize(cameraPosition-vP); if(dot(n,v)<0.) n=-n;
        float g=vnoise(vO*9.)*.6+vnoise(vO*24.)*.4;
        vec3 alb=mix(vec3(.40,.14,.055),vec3(.56,.23,.1),g);
        // deux bandes incisées sur le col et la panse
        float a=atan(vO.x,vO.z); float z=abs(fract(a*2.546)-.5); float b=smoothstep(.03,.0,abs(vO.y-.56-z*.12)-.012)+smoothstep(.025,.0,abs(vO.y+.62)-.012); alb=mix(alb,vec3(.92,.72,.45),clamp(b,0.,1.)*.75);
        vec3 l=ambient(n)*1.5+uMoonC*max(0.,dot(n,uMoonDir))+vec3(1.,.55,.22)*(.3+.35*pow(1.-max(dot(n,v),0.),2.))*uK+pointLight(vP,n,uStarP,uStarC,.02,.4);
        vec3 c=alb*l; float open=0.;
        vec3 q=normalize(vO*vec3(1.,1.,1.));
        for(int i=0;i<6;i++){
          vec3 h=normalize(uH[i]); float dd=dot(q,h); if(dd<.6) continue;
          vec3 r=normalize(cross(vec3(0.,1.,0.),h)), u=cross(h,r); vec2 e=vec2(dot(q,r),dot(q,u));
          float rr=length(e)+.012*sin(atan(e.y,e.x)*5.+float(i)); float pl=uPlug[i];
          float hole=smoothstep(.165,.14,rr); c=mix(c,vec3(.05,.015,.005),smoothstep(.2,.165,rr)*.6*(1.-pl));
          c+=hole*(1.-pl)*vec3(6.,3.3,1.15)*uK*(.85+.15*sin(uTime*7.+float(i)*2.)); open+=(1.-pl)*exp(-rr*6.)*.4;
          vec2 t=e/(.92-.12*pl)*vec2(1.,1.)+vec2(.5,.42); float m=texture2D(uHand,clamp(t,0.,1.)).r*step(.001,pl);
          c=mix(c,uMain[i]*(.28+l*1.15)+uMain[i]*exp(-rr*7.)*.5*uK,smoothstep(.35,.6,m)*smoothstep(0.,.35,pl));
        }
        c+=vec3(1.,.5,.18)*open*uK*.5;
        if(vO.y>.6&&length(vO.xz)<.52) c+=vec3(3.2,1.8,.7)*uK*smoothstep(1.05,.6,vO.y); // lueur de l'intérieur par le col
        gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),1.); }`,
  }))
  g.add(body)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: uni.uK, uS: { value: 1.35 } },
    vertex: `varying vec2 vU; uniform float uS; void main(){ vU=position.xy; vec4 mv=viewMatrix*modelMatrix*vec4(0.,.15,0.,1.); mv.xyz-=normalize(-mv.xyz)*.4; mv.xy+=position.xy*uS; gl_Position=projectionMatrix*mv; }`,
    fragment: `varying vec2 vU; uniform float uK,uTime; void main(){ float r=length(vU); if(r>1.) discard; float a=atan(vU.y,vU.x);
      float g=exp(-r*4.)*.62*(1.-r); g+=pow(abs(cos(a*2.+uTime*.25)),36.)*exp(-r*5.)*.35; gl_FragColor=vec4(vec3(1.,.62,.27)*g*uK*(1.-r*r),1.); }`,
  })); halo.renderOrder = 25; halo.frustumCulled = false
  g.add(halo); body.scale.setScalar(0.27); body.frustumCulled = false; body.layers.enable(2); halo.layers.enable(2)

  // la main qui vole vers la jarre
  const fu = { uHand: { value: hand }, uC: { value: new THREE.Color() }, uA: { value: 0 }, uS: { value: 0.3 }, uR: { value: 0 } }
  const fly = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: fu,
    vertex: `varying vec2 vU; uniform float uS,uR; void main(){ vU=position.xy*.5+.5; vec4 mv=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); float c=cos(uR),s=sin(uR); mv.xy+=mat2(c,s,-s,c)*position.xy*uS; gl_Position=projectionMatrix*mv; }`,
    fragment: `varying vec2 vU; uniform sampler2D uHand; uniform vec3 uC; uniform float uA; void main(){ float m=texture2D(uHand,vU).r; float r=length(vU-.5)*2.; gl_FragColor=vec4(uC*(smoothstep(.3,.7,m)*1.5+exp(-r*r*3.5)*.35*(1.-smoothstep(.8,1.,r)))*uA,1.); }`,
  })); fly.renderOrder = 27; fly.frustumCulled = false; fly.visible = false

  const S = { n: 0, spin: 0, to: 0, q: [], cur: null, scale: 1 }
  const p = V(), side = V()
  const api = {
    attend: false,
    g, fly, body, S, holes: HOLES,
    get mains() { return S.n },
    set(k) { uni.uK.value = k; g.scale.setScalar(clamp(k * 4)) },
    // une main part de `from` ; `done` est appelé quand elle se pose
    give(i, from, done, now) { S.q.push({ i, from: from.clone(), done, now }) },
    busy: () => !!(S.cur || S.q.length),
    update(dt, t, jarPos, camera, still) {
      if (!S.cur && S.q.length) { S.cur = S.q.shift(); S.cur.t = 0 }
      const c = S.cur
      if (c) {
        c.t += dt / (still || c.now ? 0.01 : S.q.length ? 0.45 : 1.05)
        const k = clamp(c.t), e = k * k * (3 - 2 * k)
        side.setFromMatrixColumn(camera.matrixWorld, 1)
        p.copy(c.from).lerp(jarPos, e).addScaledVector(side, Math.sin(k * 3.14) * 0.7)
        fly.position.copy(p); fly.visible = k < 1
        fu.uC.value.set(MAINS[c.i]); fu.uA.value = smooth(0, 0.15, k) * 1.1; fu.uS.value = lerp(0.42, 0.24, e); fu.uR.value = Math.sin(k * 6) * 0.35 * (1 - k)
        // le trou à boucher se présente face à nous
        const h = HOLES[c.i], cam = Math.atan2(camera.position.x - jarPos.x, camera.position.z - jarPos.z); S.to = cam - Math.atan2(h.x, h.z)
        if (k >= 1) { S.cur = null; S.n = Math.max(S.n, c.i + 1); (S.plug ??= [])[c.i] = t; S.hold = t + 2.6; c.done?.() }
      }
      if (api.attend && !c) { const h = HOLES[5]; S.to = Math.atan2(camera.position.x - jarPos.x, camera.position.z - jarPos.z) - Math.atan2(h.x, h.z); if (still) S.spin = S.to }
      if (!still) { if (c || api.attend || t < (S.hold ?? 0)) { let d = (S.to - S.spin) % 6.283; if (d > 3.1416) d -= 6.283; if (d < -3.1416) d += 6.283; S.spin += d * (1 - Math.exp(-6 * dt)) } else S.spin += dt * 0.45 }
      for (let i = 0; i < 6; i++) uni.uPlug.value[i] = S.plug?.[i] != null ? (still ? 1 : smooth(0, 0.35, t - S.plug[i] + 0.12)) : 0
      if (api.attend && S.plug?.[5] == null) uni.uPlug.value[5] = still ? 0.14 : 0.11 + 0.07 * Math.sin(t * 3.2) // l'empreinte à remplir palpite
      body.rotation.y = S.spin
    },
    plugged: (i) => S.plug?.[i] != null,
  }
  return api
}

// ---------- les cinq personnages, petites figures de bois peint ----------
const cyl = (a, b, r0, r1, seg = 8) => { const d = b.clone().sub(a), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, seg).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z) }
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).translate(x, y, z)
function doll({ robe, robe2, pat = 0, h = 1.05, hat = [], arms, prop = [], bas = 0.36 }) {
  const P = [], R = (g, c, o) => P.push(paint(g, c, o))
  const prof = [[0.001, 0], [bas, 0], [bas * 1.04, 0.05], [bas * 0.8, h * 0.45], [0.2, h * 0.86], [0.12, h * 0.98], [0.001, h]].map((a) => new THREE.Vector2(...a))
  R(new THREE.LatheGeometry(prof, 26), robe, { c2: robe2, pat }); R(new THREE.TorusGeometry(bas * 1.02, 0.03, 6, 26).rotateX(Math.PI / 2).translate(0, 0.05, 0), OR, { metal: 0.6 })
  const y = h + 0.2
  R(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 12).translate(0, h, 0), PEAU); R(ball(0.25, 0, y, 0, 0.94, 1.06, 0.96), PEAU)
  for (const s of [-1, 1]) { R(ball(0.042, s * 0.088, y + 0.02, 0.215, 1, 1.15, 0.5), 0xfff4e2); R(ball(0.024, s * 0.088, y + 0.018, 0.236, 1, 1.1, 0.5), 0x120805); R(ball(0.045, s * 0.235, y, 0, 0.5, 1, 0.8), PEAU); R(new THREE.TorusGeometry(0.036, 0.009, 4, 10, 2.4).rotateZ(0.37).translate(s * 0.088, y + 0.062, 0.222), 0x120805) }
  R(ball(0.036, 0, y - 0.045, 0.24, 1.1, 0.8, 0.8), 0x4a2412); R(new THREE.TorusGeometry(0.062, 0.013, 5, 14, 2.5).rotateZ(Math.PI + 0.32).translate(0, y - 0.09, 0.215), 0xf6e2cc)
  for (const [ex, ey, ez, hx, hy, hz] of arms) { const s = Math.sign(ex), a = V(s * 0.19, h * 0.82, 0), e = V(ex, ey, ez), m = V(hx, hy, hz); R(cyl(a, e, 0.085, 0.075), robe, { c2: robe2, pat }); R(ball(0.075, ex, ey, ez), robe); R(cyl(e, m, 0.05, 0.042), PEAU); R(ball(0.062, hx, hy, hz), PEAU) }
  for (const [g, c, o] of [...hat, ...prop]) R(g, c, o)
  return mergeGeometries(P)
}
export const PERSONNAGES = [
  { nom: 'L’enfant', dit: 'Moi, je bouche ce trou !' },
  { nom: 'L’artisan d’Abomey', dit: 'Ce qui est déchiré peut se recoudre.' },
  { nom: 'Le pêcheur de Ganvié', dit: 'Un filet se tire à plusieurs.' },
  { nom: 'Le musicien', dit: 'Seul, c’est un son. Ensemble, c’est la fête.' },
  { nom: 'L’Amazone', dit: 'Je veille. Monte.' },
]
export function buildDolls(asideDir) {
  const E = Math.PI / 2
  const geos = [
    doll({ robe: 0xf2b21f, robe2: 0x14706a, pat: 5, h: 0.72, bas: 0.29, arms: [[-0.38, 0.72, 0.1, -0.44, 1.05, 0.16], [0.34, 0.42, 0.12, 0.28, 0.32, 0.3]], hat: [[ball(0.256, 0, 0.965, -0.03, 0.96, 0.92, 0.95), 0x120a07], ...[-1, 1].map((s) => [ball(0.09, s * 0.2, 1.13, -0.03), 0x120a07]), ...[-1, 1].map((s) => [ball(0.035, s * 0.155, 1.09, 0.03), 0xd9262e])] }),
    doll({ robe: 0x16315f, robe2: 0xf0e2c4, pat: 6, arms: [[-0.36, 0.66, 0.2, -0.22, 0.62, 0.44], [0.36, 0.66, 0.2, 0.22, 0.62, 0.44]], hat: [[new THREE.CylinderGeometry(0.2, 0.25, 0.2, 18).translate(0, 1.44, -0.01), 0x8e1220], [new THREE.TorusGeometry(0.245, 0.022, 5, 20).rotateX(E).translate(0, 1.36, -0.01), OR, { metal: 0.6 }]],
      prop: [[new THREE.BoxGeometry(0.62, 0.44, 0.02).translate(0, 0.44, 0.47), 0xe7a52c], [new THREE.BoxGeometry(0.62, 0.05, 0.03).translate(0, 0.64, 0.47), 0x8e1220], [new THREE.BoxGeometry(0.62, 0.05, 0.03).translate(0, 0.24, 0.47), 0x8e1220], [ball(0.13, -0.03, 0.44, 0.485, 1.25, 0.62, 0.12), 0x16315f], [new THREE.ConeGeometry(0.09, 0.14, 3).rotateZ(E).translate(0.17, 0.44, 0.485), 0x16315f], [new THREE.ConeGeometry(0.05, 0.1, 3).translate(-0.02, 0.54, 0.485), 0x8e1220]] }),
    doll({ robe: 0x14706a, robe2: 0xf0e2c4, pat: 3, h: 0.95, arms: [[-0.4, 0.62, 0.12, -0.5, 0.78, 0.26], [0.36, 0.5, 0.18, 0.36, 0.3, 0.32]], hat: [[new THREE.ConeGeometry(0.46, 0.3, 22).translate(0, 1.44, 0), 0xc99a4a], [ball(0.04, 0, 1.6, 0), 0x8e1220]],
      prop: [[cyl(V(-0.5, -0.25, 0.26), V(-0.5, 1.5, 0.26), 0.022, 0.022, 6), 0x6b3d1c], [ball(0.13, -0.5, -0.3, 0.26, 0.75, 1.5, 0.2), 0x6b3d1c],
        [new THREE.SphereGeometry(1, 20, 10, 0, 6.2832, E, E).scale(0.98, 0.3, 0.42).translate(0, 0.08, 0), 0x5a2f16], [new THREE.TorusGeometry(1, 0.045, 5, 30).rotateX(E).scale(0.98, 1, 0.42).translate(0, 0.08, 0), OR], [ball(0.09, 0.72, 0.3, 0), 0xffe0a0, { lit: 1 }], [cyl(V(0.72, 0.06, 0), V(0.72, 0.24, 0), 0.015, 0.015, 5), 0x6b3d1c]] }),
    doll({ robe: 0xc02a5a, robe2: 0xf2c23a, pat: 5, arms: [[-0.4, 0.68, 0.16, -0.34, 0.92, 0.4], [0.4, 0.62, 0.18, 0.3, 0.78, 0.42]], hat: [[ball(0.262, 0, 1.3, -0.03, 0.96, 0.9, 0.95), 0x120a07], [new THREE.TorusGeometry(0.245, 0.035, 6, 20).rotateX(E - 0.2).translate(0, 1.37, 0), 0xf2c23a]],
      prop: [...gankoguiParts(0.42).map(([g, c, o]) => [g.rotateZ(0.12).translate(-0.34, 1.02, 0.46), c, o]), [cyl(V(0.3, 0.74, 0.44), V(-0.1, 1.05, 0.6), 0.02, 0.016, 6), 0x8a5a2a]] }),
    doll({ robe: 0x7a4a22, robe2: 0xe8d2a4, pat: 3, h: 1.12, bas: 0.33, arms: [[-0.4, 0.72, 0.08, -0.42, 0.44, 0.24], [0.4, 0.74, 0.06, 0.46, 0.52, 0.24]], hat: [[ball(0.258, 0, 1.36, -0.035, 0.95, 0.92, 0.95), 0x140c08], [new THREE.TorusGeometry(0.25, 0.026, 6, 22).rotateX(E - 0.12).translate(0, 1.41, 0), 0xf0ead8]],
      prop: [[new THREE.TorusGeometry(0.265, 0.05, 6, 22).rotateX(E).translate(0, 0.56, 0), 0x8e1220], [cyl(V(0.44, 0.1, 0.24), V(0.6, 1.5, 0.12), 0.035, 0.022, 7), 0x3a2417], [cyl(V(0.42, -0.06, 0.25), V(0.45, 0.2, 0.235), 0.055, 0.04, 7), 0x6b3d1c], [new THREE.BoxGeometry(0.62, 0.1, 0.016).rotateZ(-0.35).translate(-0.18, 0.36, 0.36), 0xcfd6e0, { metal: 1 }], [ball(0.05, 0, 0.98, 0.17), 0xf0ead8], ...[-1, 1].map((s) => [ball(0.035, s * 0.09, 1.0, 0.15), 0xd9262e])] }),
  ]
  const group = new THREE.Group()
  const items = geos.map((geo, i) => {
    const s = stations[i], g = new THREE.Group(), m = new THREE.Mesh(geo, propMaterial()), sol = i === 0
    if (!sol) { const st = new THREE.Mesh(paint(new THREE.CylinderGeometry(0.014, 0.014, 4, 5).translate(0, 3.6, 0), 0xd8a548), propMaterial()); g.add(st) }
    m.traverse((o) => o.layers.enable(2)); g.add(m); group.add(g)
    g.rotation.y = Math.atan2(-s.dir.x, -s.dir.z)
    return { i, g, m, sol, home: V(), hop: 0, lit: 0, side: Math.sign(asideDir[i].dir.dot(s.right)) || 1 }
  })
  return { group, items,
    // à côté du message en paysage, dessous en portrait
    fit(aspect) {
      for (const it of items) {
        const s = stations[it.i], tall = aspect < 0.95, k = tall ? [0.86, 0.74, 0.74, 0.64, 0.74][it.i] : 1
        const [x, y, z] = tall ? [[-0.85, 0, -1.5], [0.15, -2.95, 0.5], [0.1, -2.6, 0.5], [0.1, -3.25, 0.5], [0.1, -2.95, 0.5]][it.i] : [[it.side * 2.35, 0, -0.5], [it.side * 2.75, -1.35, -0.1], [it.side * 3.1, -0.95, -0.1], [it.side * 2.75, -1.1, -0.1], [it.side * 2.6, -1.0, -0.2]][it.i]
        it.home.copy(s.msg).addScaledVector(s.right, x).addScaledVector(s.dir, z); it.home.y += y
        if (it.sol) it.home.y = hill(it.home.x, it.home.z) - 0.02
        it.g.scale.setScalar(k); it.g.position.copy(it.home); it.center = it.home.clone(); it.center.y += 0.7 * k
      }
    } }
}

// ---------- gankogui : la double cloche de fer ----------
function gankoguiParts(s) {
  const one = (h, r) => { const g = new THREE.CylinderGeometry(r * 0.42, r, h, 18, 1, true).scale(1, 1, 0.62); return g }
  return [[one(1, 0.34).translate(0, -0.5, 0).scale(s, s, s), 0x9a7a4a, { metal: 1 }], [one(0.62, 0.21).translate(0.08, -0.34, 0.27).scale(s, s, s), 0xc49a52, { metal: 1 }],
    [new THREE.TorusGeometry(0.13, 0.05, 6, 14, Math.PI).translate(0, 0.02, 0.1).scale(s, s, s), 0x6a5030, { metal: 1 }], [new THREE.TorusGeometry(0.34, 0.025, 5, 20).rotateX(Math.PI / 2).scale(1, 1, 0.62).translate(0, -1, 0).scale(s, s, s), 0xd8b060, { metal: 1 }]]
}
export const gankoguiGeometry = () => mergeGeometries([...gankoguiParts(1.15).map(([g, c, o]) => paint(g, c, o)), ...bowGeometry(0.34, 0xc4101c).map((g) => g.translate(0, 0.16, 0.1)), paint(new THREE.CylinderGeometry(0.012, 0.012, 2.4, 4).translate(0, 1.35, 0.05), 0xd8a548)])

// ---------- masque Guèlèdè ----------
export function masqueGeometry() {
  const P = [], R = (g, c, o) => P.push(paint(g, c, o)), E = Math.PI / 2
  R(ball(0.62, 0, 0, 0, 0.86, 1.05, 0.72), 0xb5622a)
  for (const s of [-1, 1]) {
    R(ball(0.15, s * 0.21, 0.1, 0.37, 1.15, 0.62, 0.5), 0xfaf0dc); R(ball(0.055, s * 0.21, 0.1, 0.435, 1, 1, 0.6), 0x140a06)
    R(new THREE.TorusGeometry(0.17, 0.024, 5, 14, 2.4).rotateZ(0.37).scale(1.1, 0.75, 1).translate(s * 0.21, 0.14, 0.41), 0x140a06)
    R(ball(0.1, s * 0.55, 0.02, -0.02, 0.5, 1.5, 0.8), 0xb5622a)
    for (const k of [-1, 0, 1]) R(new THREE.BoxGeometry(0.15, 0.022, 0.03).rotateY(s * 0.75).translate(s * 0.36, -0.14 + k * 0.065, 0.33), 0xf4e2c0)
  }
  R(ball(0.1, 0, -0.06, 0.46, 0.95, 1.5, 0.9), 0xa0521f); R(ball(0.13, 0, -0.3, 0.39, 1.35, 0.42, 0.55), 0x8e1220); R(ball(0.12, 0, -0.385, 0.36, 1.25, 0.42, 0.55), 0x7a0f1c)
  // coiffe nouée, puis deux oiseaux face à face
  for (const [y, r, c] of [[0.42, 0.47, 0x16315f], [0.56, 0.42, 0xf4e6d2], [0.7, 0.35, 0xc4101c], [0.82, 0.25, 0xf0b53a]]) R(new THREE.TorusGeometry(r, 0.1, 8, 26).rotateX(E).scale(1, 1, 0.84).translate(0, y, -0.02), c)
  R(ball(0.3, 0, 0.8, -0.02, 1, 0.45, 0.85), 0xf0b53a)
  for (const s of [-1, 1]) { R(ball(0.13, s * 0.2, 1.05, 0, 1.4, 0.85, 0.8), 0xf4e6d2); R(ball(0.07, s * 0.07, 1.17, 0), 0xf4e6d2); R(new THREE.ConeGeometry(0.03, 0.1, 6).rotateZ(s * E).translate(s * 0.0, 1.17, 0), 0xc4101c); R(new THREE.ConeGeometry(0.07, 0.24, 6).rotateZ(-s * E * 1.2).translate(s * 0.4, 1.02, 0), 0x16315f) }
  R(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 4).translate(0, 2.0, -0.05), 0xd8a548)
  return mergeGeometries(P)
}

// ---------- calebasse ajourée, lampe de la cime ----------
export function calebasseGeometry() { return new THREE.LatheGeometry([[0.001, -0.62], [0.36, -0.55], [0.6, -0.28], [0.62, 0.02], [0.46, 0.3], [0.24, 0.5], [0.15, 0.72], [0.17, 0.95], [0.08, 1.02], [0.001, 1.02]].map((a) => new THREE.Vector2(...a)), 28) }
export const calebasseMaterial = () => material({
  uniforms: { uLit: { value: 0 } },
  vertex: `varying vec3 vO,vP,vN; void main(){ vO=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragment: /* glsl */ `varying vec3 vO,vP,vN; uniform float uLit;
    #include <kit>
    void main(){ vec3 n=normalize(vN); float a=atan(vO.x,vO.z)/6.2832+.5; vec3 alb=mix(vec3(.5,.24,.07),vec3(.66,.36,.12),vnoise(vO*8.));
      float tri=abs(fract(a*14.)-.5)*.2; alb=mix(alb,vec3(.09,.035,.012),smoothstep(.012,.0,abs(vO.y-.32-tri)-.012)+smoothstep(.012,.0,abs(vO.y+.44+tri*.6)-.012));
      vec3 c=alb*(baseLight(vP,n,.4)*1.1+vec3(1.,.55,.2)*(.22+uLit*.5));
      float row=floor((vO.y+.34)/.15); vec2 q=vec2(fract(a*14.+.5*mod(row,2.))-.5,fract((vO.y+.34)/.15)-.5); float in1=step(0.,row)*step(row,3.);
      float r=length(q*vec2(.27*length(vO.xz)*1.7,.15)*7.); c+=in1*smoothstep(.36,.26,r)*vec3(4.2,2.2,.75)*(.65+uLit*1.6);
      gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),1.); }`,
})

// ---------- guirlandes de cauris et fanions vert, jaune, rouge ----------
export function buildGuirlandes() {
  const parts = [], r = rng(64), up = V(0, 1, 0), f = V(), s = V(), c = V()
  const uy = (y) => samples.findIndex((q) => q.y >= y)
  const line = (y0, y1, an, rad, step, span, sag, each) => {
    let acc = 0, n = 0, prev = null
    for (let i = uy(y0); i < uy(y1); i++) {
      const a = samples[i], b = samples[i + 1]; f.copy(b).sub(a).normalize(); s.crossVectors(f, up).normalize()
      acc += a.distanceTo(b); if (acc < step) continue; acc = 0
      const w = (n % span) / span, p = c.copy(a).addScaledVector(s, Math.cos(an) * rad).addScaledVector(up, Math.sin(an) * rad - Math.sin(w * Math.PI) * sag).clone(); n++
      if (stations.some((q) => Math.abs(q.pos.y - p.y) < 4 && distToSegment(p, q.pos, q.msg) < 1.9)) { prev = null; continue }
      if (prev && prev.distanceTo(p) < step * 3) parts.push(paint(cyl(prev, p, 0.012, 0.012, 4), 0x3a2417))
      each(p, Math.atan2(f.x, f.z), n); prev = p
    }
  }
  const cauri = (p, ry, n) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r.range(-0.4, 0.4), ry + Math.PI / 2 + r.range(-0.5, 0.5), 0)).setPosition(p.x, p.y - 0.1, p.z)
    parts.push(paint(new THREE.SphereGeometry(0.1, 12, 8).scale(0.72, 1.05, 0.55).applyMatrix4(m), 0xfbeeda, { metal: 0.12 })); for (const z of [1, -1]) parts.push(paint(new THREE.BoxGeometry(0.022, 0.14, 0.012).translate(0, 0, z * 0.052).applyMatrix4(m), 0x5a2a16)) }
  line(18.4, 27.6, 0.42, 1.62, 0.24, 13, 0.42, cauri)
  const FAN = [0x0b8a4a, 0xf6c81e, 0xd9202c]
  const fanion = (p, ry, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.42, 0.03], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals()
    parts.push(paint(g.rotateY(ry + Math.PI / 2 + r.range(-0.25, 0.25)).translate(p.x, p.y, p.z), FAN[n % 3])) }
  line(18.8, 28.2, 2.35, 1.6, 0.4, 9, 0.35, fanion); line(29, 38.5, 0.75, 1.68, 0.4, 9, 0.35, fanion)
  const mesh = new THREE.Mesh(mergeGeometries(parts), propMaterial()); mesh.layers.enable(2)
  return mesh
}

// ---------- récades : les cannes-sceptres des rois du Danxomè ----------
// manche de bois coudé, bague de métal, lame ajourée où se découpe l'emblème d'un roi
const lisse = (pts, n = 40) => new THREE.Shape(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(n).map((p) => new THREE.Vector2(p.x, p.y)))
const rond = (x, y, a, b = a) => { const s = new THREE.Shape(); s.absellipse(x, y, a, b, 0, Math.PI * 2); return s }
const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
const EMBLEMES = [
  () => [lisse([[-0.4, 0], [-0.2, 0.11], [0.05, 0.11], [0.27, 0.03], [0.27, -0.03], [0.05, -0.11], [-0.2, -0.11]]), poly([[0.22, 0], [0.42, 0.2], [0.35, 0], [0.42, -0.18]]), poly([[-0.1, 0.09], [0.1, 0.27], [0.11, 0.08]]), poly([[-0.12, -0.08], [0.04, -0.25], [0.05, -0.08]])],
  () => [lisse([[-0.22, 0.08], [0.0, 0.09], [0.24, 0.1], [0.3, 0.0], [0.24, -0.07], [-0.2, -0.06]]), rond(-0.25, 0.08, 0.15), poly([[-0.42, 0.06], [-0.34, 0.12], [-0.34, -0.03], [-0.41, -0.01]]), ...[-0.24, -0.12, 0.14, 0.25].map((x) => poly([[x - 0.035, 0], [x + 0.035, 0], [x + 0.03, -0.27], [x - 0.07, -0.27], [x - 0.03, -0.22]])), lisse([[0.27, 0.05], [0.4, 0.09], [0.38, 0.25], [0.29, 0.27], [0.31, 0.22], [0.35, 0.2], [0.35, 0.12], [0.26, 0.09]])],
  () => [rond(-0.14, 0, 0.25, 0.17), ...[-0.75, -0.38, 0, 0.38, 0.75].map((a) => { const c = Math.cos(a), n = Math.sin(a), q = (l, w) => [0.07 + c * l - n * w, n * l + c * w]; return poly([q(0, -0.035), q(0.17, -0.045), q(0.34, 0), q(0.17, 0.045), q(0, 0.035)]) })],
]
export const RECADES = ['Récade au requin, le sceptre de Béhanzin', 'Récade au lion, l’emblème de Glèlè', 'Récade à l’ananas, l’emblème d’Agonglo']
// les trois emblèmes cousus sur la tenture, dessinés à plat
export function emblemes(x) {
  const F = ['#e7a52c', '#f0e2c4', '#c4201c'], C = ['#b3141f', '#0f7a55', '#e7a52c']
  ;[1, 2, 0].forEach((k, i) => { x.save(); x.fillStyle = F[i]; x.fillRect(44 + i * 232, 74, 216, 364); x.translate(152 + i * 232, 262); if (k === 2) x.rotate(-1.57); x.scale(228, -228)
    for (const f of EMBLEMES[k]()) { const p = f.getPoints(14); x.beginPath(); p.forEach((q, j) => (j ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); x.closePath(); x.fillStyle = C[i]; x.fill(); x.lineWidth = 0.012; x.strokeStyle = '#1a0c08'; x.setLineDash([0.03, 0.02]); x.stroke() }
    x.restore() })
}
export function recadeGeometry(k, nue) {
  const P = [], R = (g, c, o) => P.push(paint(g, c, o)), BOIS = 0x7a3a18, FER = 0xd9a24a
  const courbe = new THREE.CatmullRomCurve3([[0.03, -1.35, 0], [-0.02, -0.6, 0], [0.01, 0.2, 0], [-0.02, 0.72, 0]].map((a) => new THREE.Vector3(...a)))
  R(new THREE.TubeGeometry(courbe, 24, 0.075, 12), BOIS, { c2: 0x3a1a0a })
  R(new THREE.SphereGeometry(0.095, 12, 8).translate(0.03, -1.35, 0), BOIS); for (const y of [-1.22, -0.35, 0.42]) R(new THREE.TorusGeometry(0.083, 0.022, 6, 18).rotateX(Math.PI / 2).translate(y < -1 ? 0.025 : 0, y, 0), FER, { metal: 1 })
  // le coude, son talon et la bague
  R(new THREE.SphereGeometry(0.15, 16, 12).scale(1.05, 1.1, 0.95).translate(-0.02, 0.8, 0), BOIS)
  R(new THREE.CylinderGeometry(0.1, 0.14, 0.42, 14).rotateZ(-Math.PI / 2 - 0.08).translate(0.2, 0.8, 0), BOIS); R(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 14).rotateZ(-Math.PI / 2 - 0.08).translate(0.41, 0.785, 0), FER, { metal: 1 })
  // la lame : un cadre évasé percé, l'emblème au milieu
  const bord = (e) => [[0.42, 0.055], [0.62, 0.075], [0.8, 0.22], [1.15, 0.31], [1.45, 0.29], [1.62, 0.13]].map(([x, y]) => [x + (x < 0.7 ? e * 2.4 : x > 1.5 ? -e : 0), Math.max(0.012, y - e)])
  const tour = (s, e) => { const h = bord(e), pts = [...h, ...h.slice().reverse().map(([x, y]) => [x, -y])]; s.setFromPoints(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(56).map((p) => new THREE.Vector2(p.x, p.y))); return s }
  const cadre = tour(new THREE.Shape(), 0); cadre.holes.push(tour(new THREE.Path(), 0.062))
  const ex = { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 6 }, pose = (g) => g.translate(0, 0, -0.018).rotateZ(-0.05).translate(0, 0.81, 0)
  R(pose(new THREE.ExtrudeGeometry(cadre, ex)), FER, { metal: 1 })
  for (const f of EMBLEMES[k]()) R(pose(new THREE.ExtrudeGeometry(f, ex).translate(1.14, 0, 0.006)), 0xf6d28a, { metal: 1 })
  for (const y of k === 2 ? [-0.22, 0.22] : [0]) R(pose(new THREE.BoxGeometry(y ? 0.03 : 0.95, y ? 0.12 : 0.03, 0.02).translate(y ? 1.0 : 1.14, y, 0.012)), FER, { metal: 1 })
  // volutes de fer
  const volute = (x, y, r) => { const p = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * 12.5 - 1.57, q = r * (1 - i / 46); p.push(new THREE.Vector3(x + Math.cos(a) * q, y + r + Math.sin(a) * q, 0)) } R(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, 0.017, 5), FER, { metal: 1 }) }
  volute(0.42, 0.87, 0.15); volute(-0.13, 0.86, 0.09)
  // le ruban de Noël et le fil
  bowGeometry(0.28, 0xc4101c).forEach((g) => P.push(g.translate(0, 0.2, 0.09)))
  if (!nue) P.push(paint(new THREE.CylinderGeometry(0.011, 0.011, 1.8, 4).translate(0.1, 1.85, 0), 0xd8a548))
  return mergeGeometries(P)
}
