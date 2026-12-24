import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp, lerp, smooth, material } from './core.js'
import { paint, propMaterial, bowGeometry } from './ornaments.js'
import { recadeGeometry, emblemes } from './benin.js'
import { hill, AZ } from './world.js'

// Les six cadeaux du matin : un par personnage de la montée, et le vœu du visiteur, qui s'ouvre en dernier.
export const CADEAUX = [
  { de: 'de l’enfant', nom: 'Une camionnette en boîtes de conserve', dit: 'Fabriquée à la main, et ses phares marchent.', c1: 0xf2b21f, c2: 0x0f6a5a, pat: 5 },
  { de: 'de l’artisan d’Abomey', nom: 'Une tenture cousue', dit: 'Le lion, l’ananas et le requin des rois, découpés dans le tissu.', c1: 0x16315f, c2: 0xf0e2c4, pat: 6 },
  { de: 'du pêcheur de Ganvié', nom: 'Une pirogue et son bout de lagune', dit: 'La lampe reste allumée pour ceux qui rentrent tard.', c1: 0x14706a, c2: 0xf2c66a, pat: 3 },
  { de: 'du musicien', nom: 'Un balafon', dit: 'Il connaît déjà la chanson.', c1: 0xc02a5a, c2: 0xf2c23a, pat: 5 },
  { de: 'de l’Amazone', nom: 'Une récade', dit: 'Le messager du roi la portait : elle donnait du poids à sa parole.', c1: 0x7a1a22, c2: 0xe8d2a4, pat: 6 },
  { de: 'de la jarre', nom: 'Ton vœu', dit: '', c1: 0xf0b040, c2: 0xb3141f, pat: 0 },
]
// « Mon beau sapin » : [lame, durée en temps]
export const AIR = [[0, 1], [3, .75], [3, .25], [3, 1], [4, 1], [5, .75], [5, .25], [5, 1.5], [5, .5], [4, .5], [5, .5], [6, 1], [2, 1], [4, 1], [3, 1.4]]
export const TEMPS = 0.46

const cyl = (a, b, r0, r1 = r0, seg = 8) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, seg).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z) }
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const M = (P) => new THREE.Mesh(mergeGeometries(P.map(([g, c, o]) => paint(g, c, o))), propMaterial())

const CONTENUS = [
  () => { // camionnette : tôles de récupération, roues en capsules, phares
    const g = new THREE.Group(), R = (x, z) => [[new THREE.CylinderGeometry(0.24, 0.24, 0.14, 18).rotateX(Math.PI / 2).translate(x, 0.24, z), 0x1c1a1c], [new THREE.CylinderGeometry(0.13, 0.13, 0.16, 12).rotateX(Math.PI / 2).translate(x, 0.24, z), 0xe9dcc4, { metal: 0.7 }]]
    g.add(M([[box(2.1, 0.16, 0.86, 0, 0.42, 0), 0x3a3f48, { metal: 0.6 }], [box(1.2, 0.62, 0.9, -0.42, 0.8, 0), 0xc4201c, { c2: 0xf4e6d2, pat: 3, metal: 0.35 }], [box(0.62, 0.42, 0.88, 0.5, 0.7, 0), 0x0f7a55, { metal: 0.35 }], [box(0.5, 0.36, 0.8, 0.44, 1.07, 0), 0xf0b040, { metal: 0.35 }], [box(0.04, 0.24, 0.66, 0.7, 1.08, 0), 0x9fd0e8, { lit: 0.12 }],
      [box(0.3, 0.3, 0.84, 0.95, 0.62, 0), 0xf0b040, { metal: 0.35 }], ...[-1, 1].map((s) => [new THREE.SphereGeometry(0.09, 10, 8).translate(1.1, 0.66, s * 0.27), 0xfff0c0, { lit: 1 }]), ...[-0.62, 0.62].flatMap((x) => [...R(x, 0.44), ...R(x, -0.44)]),
      ...[-0.8, -0.45, -0.1].map((x, i) => [new THREE.SphereGeometry(0.17, 10, 8).translate(x, 1.22, i % 2 ? 0.14 : -0.12), [0xe8872a, 0x7fae3a, 0xf0c23a][i]])]))
    return { g, anime(t) { g.position.x = Math.sin(t * 1.3) * 0.32; g.rotation.y = -0.5 + Math.sin(t * 0.7) * 0.35; g.position.y = Math.abs(Math.sin(t * 7)) * 0.03 } }
  },
  () => { // tenture appliquée, qui se déroule
    const c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d')
    x.fillStyle = '#0d1a38'; x.fillRect(0, 0, 768, 512); const bord = ['#b3141f', '#e7a52c', '#f0e2c4', '#0f7a55']
    for (let i = 0; i < 32; i++) { x.fillStyle = bord[i % 4]; for (const y of [0, 476]) { x.beginPath(); x.moveTo(i * 24, y); x.lineTo(i * 24 + 24, y); x.lineTo(i * 24 + 12, y + 36); x.fill() } }
    emblemes(x)
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; tex.colorSpace = THREE.NoColorSpace
    const u = { map: { value: tex }, uD: { value: 0 } }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 2, 24, 14), material({ side: THREE.DoubleSide, uniforms: u,
      vertex: `varying vec2 vU; varying vec3 vP,vN; uniform float uD,uTime; void main(){ vU=uv; vec3 p=position; float k=1.-uv.y; p.y=1.-min(k,uD)*2.; float a=.09*k; p.z+=sin(p.x*3.+uTime*1.6+k*2.)*a+step(uD,k)*sin((k-uD)*40.)*.05; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*vec3(-cos(p.x*3.+uTime*1.6+k*2.)*a*3.,0.,1.)); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragment: `varying vec2 vU; varying vec3 vP,vN; uniform sampler2D map;
        #include <kit>
        void main(){ vec3 a=pow(texture2D(map,vU).rgb,vec3(2.2)); vec3 n=normalize(vN); float f=.92+.08*sin(vU.x*900.)*sin(vU.y*620.); gl_FragColor=vec4(withFog(a*f*(baseLight(vP,n,.6)*1.1+vec3(1.,.72,.42)*(.55+uTreeGlow*.5)),distance(cameraPosition,vP)),1.); }` }))
    const g = new THREE.Group(); g.add(m, M([[cyl([-1.65, 1.02, 0], [1.65, 1.02, 0], 0.05), 0x7a3a18], [new THREE.SphereGeometry(0.1, 10, 8).translate(-1.68, 1.02, 0), 0xd9a24a, { metal: 1 }], [new THREE.SphereGeometry(0.1, 10, 8).translate(1.68, 1.02, 0), 0xd9a24a, { metal: 1 }]]))
    m.position.y = 0; g.scale.setScalar(0.86)
    return { g, haut: 1.05, anime(t) { u.uD.value = smooth(0.2, 1.9, t) } }
  },
  () => { // pirogue sur son disque d'eau
    const g = new THREE.Group(), coque = new THREE.SphereGeometry(1, 22, 9, 0, 6.2832, Math.PI / 2, Math.PI / 2), p = coque.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setXYZ(i, x * 1.35, p.getY(i) * 0.26 + 0.24 + 0.2 * x ** 4, p.getZ(i) * 0.3) } coque.computeVertexNormals()
    const b = M([[coque, 0x6b3518], [new THREE.CapsuleGeometry(0.1, 0.24, 4, 10).translate(-0.62, 0.58, 0), 0x14706a, { c2: 0xf0e2c4, pat: 3 }], [new THREE.SphereGeometry(0.1, 12, 9).translate(-0.62, 0.9, 0), 0x3a1d10], [new THREE.ConeGeometry(0.24, 0.15, 14).translate(-0.62, 1.0, 0), 0xc99a4a], [cyl([-0.36, -0.1, 0.2], [-0.5, 1.45, 0.16], 0.018), 0x8a5a2a], [cyl([1.12, 0.36, 0], [1.16, 0.78, 0], 0.014), 0x8a5a2a], [new THREE.SphereGeometry(0.1, 12, 9).translate(1.1, 0.7, 0), 0xffdf9a, { lit: 1 }]])
    const eau = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48).rotateX(-Math.PI / 2), material({ transparent: true, depthWrite: false,
      vertex: `varying vec3 vO,vP; void main(){ vO=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragment: `varying vec3 vO,vP;
        #include <kit>
        void main(){ float r=length(vO.xz)/1.75; float w=vnoise(vec3(vO.x*3.,uTime*.8,vO.z*3.)); float on=smoothstep(.06,.0,abs(fract(r*4.-uTime*.35)-.5)-.02)*(1.-r); float lp=exp(-length(vO.xz-vec2(1.,.0))*2.2);
          vec3 c=mix(vec3(.01,.07,.1),vec3(.08,.3,.34),w)+on*vec3(.2,.4,.4)+lp*vec3(1.6,.9,.35)*(.5+w); gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),smoothstep(1.,.8,r)*.93); }` }))
    g.add(eau, b); return { g, anime(t) { b.position.y = 0.03 * Math.sin(t * 1.9); b.rotation.z = 0.05 * Math.sin(t * 1.4); b.rotation.x = 0.06 * Math.sin(t * 1.1); g.rotation.y = -0.35 + 0.25 * Math.sin(t * 0.4) } }
  },
  () => { // balafon : sept lames, leurs calebasses et deux mailloches
    const g = new THREE.Group(), P = [], X = (i) => -1.2 + i * 0.4, W = (i) => 1.02 - i * 0.075
    for (const z of [-0.42, 0.42]) P.push([cyl([-1.5, 0.52, z], [1.5, 0.52, z * 0.72], 0.045), 0x6b3518]); for (const x of [-1.42, 1.42]) for (const z of [-0.4, 0.4]) P.push([cyl([x, 0, z * 1.1], [x, 0.62, z * (x > 0 ? 0.75 : 1)], 0.045), 0x6b3518])
    for (let i = 0; i < 7; i++) P.push([new THREE.SphereGeometry(0.2 - i * 0.012, 14, 10).scale(1, 1.15, 1).translate(X(i), 0.3, 0), 0xc98a3a])
    g.add(M(P)); const lames = [], n = 7
    for (let i = 0; i < n; i++) { const m = M([[new THREE.BoxGeometry(0.3, 0.07, W(i)), 0x9a4f22, { c2: 0x6b2f12 }]]); m.position.set(X(i), 0.6, 0); g.add(m); lames.push(m) }
    const mail = [-1, 1].map(() => { const m = M([[cyl([0, 0, 0], [0, 0.95, 0.75], 0.022), 0xe0b070], [new THREE.SphereGeometry(0.095, 12, 9), 0xc4101c]]); g.add(m); return m })
    let v = 0; const debut = 0.9, temps = []; { let a = 0; for (const [, d] of AIR) { temps.push(a); a += d * TEMPS } temps.fin = a }
    return { g, haut: 0.1, debut, anime(t, dt) { // les mailloches suivent la mélodie qu'on entend
      const T = t - debut, q = T
      let k = -1; for (let i = 0; i < temps.length; i++) if (T >= temps[i]) k = i
      lames.forEach((m, i) => { const on = q > 0 && k >= 0 && AIR[k][0] === i ? Math.exp(-(T - temps[k]) * 5) : 0; m.material.uniforms.uLit.value = 0.08 + on * 1.5; m.position.y = 0.6 - on * 0.03 })
      const joue = q > 0 && T < temps.fin
      mail.forEach((m, j) => { let a = -1, b = -1; for (let i = 0; i < AIR.length; i++) if (i % 2 === j) { if (temps[i] <= T) a = i; else { b = i; break } }
        const ia = a < 0 ? (j ? 4 : 1) : AIR[a][0], ib = b < 0 ? ia : AIR[b][0], ta = a < 0 ? -0.5 : temps[a], tb = b < 0 ? T + 1 : temps[b], e = clamp((T - ta) / Math.max(0.05, tb - ta))
        m.position.set(lerp(X(ia), X(ib), smooth(0.1, 0.9, e)), 0.71 + (joue ? Math.min(0.42, (tb - ta) * 0.5) * Math.sin(Math.PI * e) : 0.12), 0.1 + j * 0.12); m.rotation.x = joue ? -0.25 * Math.sin(Math.PI * e) : 0 })
    } }
  },
  () => { const g = new THREE.Group(), m = new THREE.Mesh(recadeGeometry(1, true), propMaterial()); m.position.x = -0.55; m.material.uniforms.uLit.value = 0.18; g.add(m); g.scale.setScalar(0.92); return { g, haut: 1.15, anime(t) { g.rotation.y = 0.55 * Math.sin(t * 0.6); m.rotation.z = 0.05 * Math.sin(t * 0.9) } } },
  () => { // le vœu : une étoile de papier plié
    const v = [], P = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832 + Math.PI / 2, r = i % 2 ? 0.36 : 0.9; P.push([Math.cos(a) * r, Math.sin(a) * r, 0]) }
    for (const z of [0.24, -0.24]) for (let i = 0; i < 10; i++) { const a = P[i], b = P[(i + 1) % 10]; (z > 0 ? [[0, 0, z], a, b] : [[0, 0, z], b, a]).forEach((q) => v.push(...q)) }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); s.computeVertexNormals(); s.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2))
    const g = new THREE.Group(), m = M([[s, 0xffc24a, { metal: 1 }]]); m.material.uniforms.uLit.value = 1.1; g.add(m)
    return { g, haut: 1.0, anime(t) { g.rotation.y = 0.5 * Math.sin(t * 0.8); g.position.y = 1.0 + 0.25 * smooth(0, 2, t) } }
  },
]

export function buildCadeaux(parts, camera) {
  const group = new THREE.Group(), v = new THREE.Vector3(), v2 = new THREE.Vector3()
  const lumiere = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), rond = new THREE.PlaneGeometry(2, 2)
  const items = CADEAUX.map((c, i) => {
    const w = i === 5 ? 3.3 : [2.9, 3.0, 3.2, 3.2, 2.7][i], h = i === 5 ? 2.3 : [2.0, 2.4, 1.8, 1.9, 2.6][i], e = 0.09
    const g = new THREE.Group(), or = { metal: 0.5 }
    // la boîte : quatre parois et un fond, ruban collé sur les côtés
    const P = [[box(w, e, w, 0, e / 2, 0), c.c1]]
    for (const s of [-1, 1]) P.push([box(w, h, e, 0, h / 2, s * (w / 2 - e / 2)), c.c1, { c2: c.c2, pat: c.pat }], [box(e, h, w - e * 2, s * (w / 2 - e / 2), h / 2, 0), c.c1, { c2: c.c2, pat: c.pat }], [box(w - e * 2, h - 0.05, 0.02, 0, h / 2, s * (w / 2 - e - 0.01)), 0x8a4a18, { lit: 0.05 }], [box(0.02, h - 0.05, w - e * 2, s * (w / 2 - e - 0.01), h / 2, 0), 0x8a4a18, { lit: 0.05 }], [box(w * 0.14, h, 0.03, 0, h / 2, s * (w / 2 + 0.014)), i === 5 ? c.c2 : 0xf2c66a, or], [box(0.03, h, w * 0.14, s * (w / 2 + 0.014), h / 2, 0), i === 5 ? c.c2 : 0xf2c66a, or])
    const boite = M(P)
    const rib = i === 5 ? c.c2 : 0xf2c66a, L = w * 1.07, hl = h * 0.17
    const cv = new THREE.Group(), couvercle = M([[box(L, hl, L, 0, hl / 2, 0), c.c1, { c2: c.c2, pat: c.pat === 3 ? 0 : c.pat }]])
    const rubans = M([[box(w * 0.14, hl + 0.03, L + 0.04, 0, hl / 2 + 0.01, 0), rib, or], [box(L + 0.04, hl + 0.03, w * 0.14, 0, hl / 2 + 0.01, 0), rib, or]])
    const noeud = new THREE.Mesh(mergeGeometries(bowGeometry(w * 0.46, rib)), propMaterial()); noeud.position.y = hl + 0.06
    cv.add(couvercle, rubans, noeud); cv.position.y = h - hl * 0.55
    // la lumière qui sort, et la lueur qui aide à le repérer de loin
    const fu = { uK: { value: 0 }, uC: { value: new THREE.Color(i === 5 ? 0xffc860 : 0xffdf9a) } }
    const jet = new THREE.Mesh(lumiere, material({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: fu,
      vertex: `varying vec2 vU; void main(){ vU=uv; vec4 o=modelMatrix*vec4(0.,position.y,0.,1.); vec3 d=normalize(vec3(cameraPosition.z-o.z,0.,o.x-cameraPosition.x)); o.xyz+=d*position.x*${(w * 1.9).toFixed(2)}*(.42+.58*uv.y); gl_Position=projectionMatrix*viewMatrix*o; }`,
      fragment: `varying vec2 vU; uniform float uK,uTime,uJour; uniform vec3 uC; void main(){ float x=abs(vU.x-.5)*2.; float r=.75+.25*sin(vU.x*24.+uTime*.8)*sin(vU.x*11.-uTime*.5); gl_FragColor=vec4(uC*pow(max(1.-x,0.),1.5)*pow(max(1.-vU.y,0.),1.6)*r*uK*mix(1.,.45,uJour),1.); }` }))
    jet.scale.y = 7; jet.position.y = h * 0.7; jet.renderOrder = 21; jet.frustumCulled = false
    const hu = { uK: { value: 0 }, uC: fu.uC }
    const halo = new THREE.Mesh(rond, material({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: hu,
      vertex: `varying vec2 vU; void main(){ vU=position.xy; vec4 mv=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*${(w * 1.35).toFixed(2)}; gl_Position=projectionMatrix*mv; }`,
      fragment: `varying vec2 vU; uniform float uK; uniform vec3 uC; void main(){ float r=length(vU); if(r>1.) discard; gl_FragColor=vec4(uC*exp(-r*r*4.)*(1.-r)*uK,1.); }` }))
    halo.position.y = h * 0.62; halo.renderOrder = 21; halo.frustumCulled = false
    const cont = CONTENUS[i](), porte = new THREE.Group(); porte.add(cont.g); porte.visible = false
    g.add(boite, cv, jet, halo, porte); group.add(g)
    return { i, g, w, h, hl, lueurs: [jet, halo], cv, noeud, rubans, couvercle, jet: fu.uK, halo: hu.uK, porte, cont, t: -1, tremble: 0, centre: new THREE.Vector3(), mats: [boite, couvercle, rubans, noeud].map((m) => m.material.uniforms.uLit) }
  })
  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false })
  const api = {
    group, items, n: 0,
    // en paysage, un arc de six ; en portrait, deux rangées de trois. Le vœu au milieu, devant.
    place(aspect) {
      const tall = aspect < 1.05
      items.forEach((it, i) => {
        const [lat, r, k] = tall ? [[-4.4, 20.6, 0.9], [0, 19.4, 0.9], [4.4, 20.6, 0.9], [-4.1, 25.4, 0.88], [4.1, 25.4, 0.88], [0, 26, 0.92]][i] : [[-13, 22.6, 1], [-7.9, 23.9, 1], [8.4, 24, 1], [3.2, 22.6, 1], [13.4, 22.8, 1], [-2.2, 25.2, 1]][i]
        const a = AZ + Math.atan2(lat, r); const x = Math.sin(a) * r, z = Math.cos(a) * r
        it.g.position.set(x, hill(x, z) - 0.06, z); it.g.rotation.y = AZ + Math.atan2(lat, r) * 0.9 + [0.16, -0.12, 0.1, -0.08, -0.15, 0.05][i]; it.g.scale.setScalar(k)
        it.centre.set(x, it.g.position.y + it.h * 0.6 * k, z)
      })
    },
    // renvoie 'ouvert', 'dernier' (le vœu attend les autres) ou null
    ouvrir(i, t) {
      const it = items[i]; if (it.t >= 0) return null
      if (i === 5 && api.n < 5) { it.tremble = 1; return 'dernier' }
      it.t = t; api.n++; return 'ouvert'
    },
    refermer() { api.n = 0; for (const it of items) { it.t = -1; it.porte.visible = false; it.cv.position.set(0, it.h - it.hl * 0.55, 0); it.cv.rotation.set(0, 0, 0); it.noeud.scale.setScalar(1); it.noeud.position.y = it.hl + 0.06; it.rubans.scale.setScalar(1); it.rubans.visible = it.noeud.visible = true } },
    // pres : 1 quand la caméra est devant les cadeaux ; repere : appel à les ouvrir, vu de loin
    update(dt, t, pres, repere, still) {
      for (const it of items) {
        it.lueurs[0].visible = it.jet.value > 0.01; it.lueurs[1].visible = it.halo.value > 0.01
        const e = it.t < 0 ? 0 : still ? 9 : t - it.t
        it.tremble = Math.max(0, it.tremble - dt * 1.4)
        it.g.rotation.z = still ? 0 : Math.sin(t * 38) * 0.03 * it.tremble
        const appel = it.t < 0 ? (0.5 + 0.5 * Math.sin(t * 2.1 - it.i * 0.7)) : 0
        it.halo.value = it.t < 0 ? (0.16 + (still ? 0.12 : 0.24 * appel)) * repere * (1 - 0.7 * pres) : 0
        for (const m of it.mats) m.value = it.t < 0 ? 0.1 + 0.16 * appel * repere * (1 - 0.6 * pres) : 0.08
        if (it.t < 0) { it.jet.value = 0; if (!still && repere > 0.2) it.cv.position.y = it.h - it.hl * 0.55 + 0.05 * appel * pres; continue }
        // 1. le ruban se défait, 2. le couvercle se lève et bascule derrière, 3. la surprise monte
        const a = smooth(0, 0.55, e), b = smooth(0.45, 1.35, e), c = smooth(0.8, 2.0, e)
        it.noeud.scale.set(1 + a * 0.9, Math.max(0.01, 1 - a), 1 + a * 0.6); it.noeud.position.y = it.hl + 0.06 + a * 0.25; it.rubans.scale.set(1 + a * 0.35, 1, 1 + a * 0.35); it.noeud.visible = it.rubans.visible = a < 0.97
        const chute = smooth(0.9, 1.7, e), saut = Math.sin(Math.PI * clamp((e - 0.45) / 1.25)) * 1.7
        it.cv.position.set(0, lerp(it.h - it.hl * 0.55, it.w * 0.42, chute) + saut, -(it.w * 0.72) * b); it.cv.rotation.x = -1.25 * b
        it.jet.value = b * (0.34 + 0.95 * Math.exp(-Math.max(0, e - 1) * 1.1)) * (it.i === 5 ? 1.5 : 1)
        it.porte.visible = c > 0.01
        const s = lerp(0.25, [1.55, 1.5, 1.4, 1.35, 1.75, 1.7][it.i], c)
        it.porte.scale.setScalar(s); it.porte.position.y = lerp(it.h * 0.25, it.h + 0.3 + (it.cont.haut ?? 0) * 1.4, c) + (still ? 0 : 0.07 * Math.sin(t * 1.5 + it.i) * c)
        it.cont.anime(still ? 3 : e - 0.8, dt)
        if (!still && e < 2.6 && e > 0.4 && Math.random() < dt * 70) { v.set((Math.random() - .5) * it.w * 0.7, it.h, (Math.random() - .5) * it.w * 0.7).applyMatrix4(it.g.matrixWorld); parts.emit(v, v2.set((Math.random() - .5) * 1.6, 3.4 + Math.random() * 3, (Math.random() - .5) * 1.6), { s: 0.07 + Math.random() * 0.07, life: 1.7, g: -1.4, c: [2, 1.3, 0.5] }) }
      }
    },
  }
  return api
}
