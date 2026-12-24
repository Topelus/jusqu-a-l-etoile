import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { U, rng, clamp, lerp, smooth, material } from './core.js'
import { STAR, nearestOnPath, stations, distToSegment, uOfY, samples } from './path.js'
import { heroBalls, bells, canes, flakes, gifts } from './layout.js'
import { hill } from './world.js'
import { artAtlas } from './art.js'
import { calebasseGeometry, calebasseMaterial, gankoguiGeometry, masqueGeometry, recadeGeometry } from './benin.js'

const lin = (h) => new THREE.Color(h)

// Matériau commun des objets : couleur par sommet, reflets de la scène, motif optionnel.
const propFrag = /* glsl */ `
  varying vec3 vP,vN,vC,vC2,vL; varying vec4 vM; uniform samplerCube uEnv; uniform float uLit;
  #include <kit>
  void main(){
    vec3 n=normalize(vN), v=normalize(cameraPosition-vP);
    vec3 alb=vC; float metal=vM.x, pat=vM.y;
    if(pat>.5&&pat<1.5) alb=mix(vC,vC2,smoothstep(.47,.5,abs(fract((vL.x+vL.y+vL.z)*1.15)-.5)*1.02+.02));
    else if(pat>1.5&&pat<2.5){ vec3 q=vL*1.9; vec3 f=fract(q)-.5; vec3 an=abs(n); float r=an.y>.6?length(f.xz):an.x>an.z?length(f.yz):length(f.xy); alb=mix(vC2,vC,smoothstep(.2,.23,r)); }
    else if(pat>2.5&&pat<3.5){ float s=abs(fract(vL.y*2.2)-.5); alb=mix(vC2,vC,smoothstep(.06,.09,s)); }
    else if(pat>5.5){ // bandes tissées
      float x=vL.x*3.2+vL.z*3.2, y=vL.y*7.; float s=mod(floor(x),3.); vec3 w=s<.5?vC:s<1.5?vC2:mix(vC,vC2,step(.5,fract(y*.5))); alb=mix(w,vec3(.85,.42,.06),step(.42,abs(fract(x)-.5))*.85)*(.86+.14*sin(vL.y*160.)); }
    else if(pat>4.5){ // pagne : rosaces et pois
      vec3 an=abs(n); vec2 u=an.y>.6?vL.xz:an.x>an.z?vL.zy:vL.xy; u*=1.35; u.x+=.5*mod(floor(u.y),2.); vec2 f=fract(u)-.5; float r=length(f), t=atan(f.y,f.x);
      alb=mix(vC,vC2,smoothstep(.02,.0,abs(r-.36-.035*cos(t*10.))-.03)); alb=mix(alb,vec3(.93,.58,.08),smoothstep(.02,.0,r-.2-.05*cos(t*6.))); alb=mix(alb,vC2,smoothstep(.02,.0,r-.09)); alb=mix(alb,vec3(.95,.86,.7),smoothstep(.02,.0,length(abs(f)-.5)-.09)); }
    vec3 l=baseLight(vP,n,.35);
    vec3 env=textureCube(uEnv,reflect(-v,n),metal>.5?1.2:2.5).rgb;
    float fr=pow(1.-max(dot(n,v),0.),4.);
    vec3 c=alb*l*(1.-metal*.6)+env*mix(vec3(.05+.5*fr),alb*1.5,metal);
    vec3 h=normalize(normalize(uGuideP-vP)+v); float dg=dot(uGuideP-vP,uGuideP-vP);
    c+=uGuideC*pow(max(dot(n,h),0.),50.)*.5/(1.+.16*dg)*mix(vec3(1.),alb*2.,metal);
    c+=alb*uTreeGlow*.35+alb*uLit+vM.w*vec3(3.4,1.9,.7);
    float sn=vM.z*smoothstep(.55,.85,n.y+(vnoise(vP*5.)-.5)*.5); c=mix(c,vec3(.46,.2,.09)*l,sn);
    gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),1.); }`
export const propMaterial = () => material({
  uniforms: { uLit: { value: 0 } }, side: THREE.DoubleSide,
  vertex: `attribute vec3 cA,cB,aL; attribute vec4 aM; varying vec3 vP,vN,vC,vC2,vL; varying vec4 vM;
    void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=cA; vC2=cB; vM=aM; vL=aL; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragment: propFrag,
})
// paint : métal, motif, poussière de terre, lumière propre
export function paint(g, c, { c2 = c, metal = 0, pat = 0, snow = 0, local, lit = 0 } = {}) {
  g = g.index ? g.toNonIndexed() : g
  const n = g.attributes.position.count, a = lin(c), b = lin(c2)
  const A = new Float32Array(n * 3), B = new Float32Array(n * 3), M = new Float32Array(n * 4), L = new Float32Array(n * 3)
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < n; i++) {
    A.set([a.r, a.g, a.b], i * 3); B.set([b.r, b.g, b.b], i * 3); M.set([metal, pat, snow, lit], i * 4)
    if (local) L.set(local(p, i, uv), i * 3); else L.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
  }
  g.setAttribute('cA', new THREE.BufferAttribute(A, 3)); g.setAttribute('cB', new THREE.BufferAttribute(B, 3)); g.setAttribute('aM', new THREE.BufferAttribute(M, 4)); g.setAttribute('aL', new THREE.BufferAttribute(L, 3))
  g.deleteAttribute('uv'); return g
}

export function bowGeometry(s, color) {
  const parts = []
  for (const k of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.42 * k, 0.4, 0.12], [0.85 * k, 0.42, 0], [0.8 * k, 0.08, -0.1], [0.3 * k, 0.02, -0.03], [0, 0, 0]].map((a) => new THREE.Vector3(...a).multiplyScalar(s)))
    parts.push(new THREE.TubeGeometry(c, 22, 0.13 * s, 6).scale(1, 1, 1.7))
    const t = new THREE.CatmullRomCurve3([[0, 0, 0], [0.3 * k, 0.0, 0.3], [0.62 * k, -0.02, 0.72]].map((a) => new THREE.Vector3(...a).multiplyScalar(s)))
    parts.push(new THREE.TubeGeometry(t, 8, 0.1 * s, 5))
  }
  parts.push(new THREE.SphereGeometry(0.2 * s, 10, 8))
  return parts.map((g) => paint(g, color, { metal: 0.45 }))
}

export function buildOrnaments(tier, tips, renderer, scene) {
  const group = new THREE.Group(), R = rng(31)
  // ---------- cadeaux ----------
  const parts = []
  for (const g of gifts) {
    const m = new THREE.Matrix4().makeRotationY(g.rot).setPosition(g.x, hill(g.x, g.z) - 0.05, g.z)
    const b = 0.05
    const box = new THREE.BoxGeometry(g.w, g.h, g.w).translate(0, g.h / 2, 0)
    const list = [paint(box, g.c1, { c2: g.c2, pat: g.pat, snow: 0.28 })]
    const lid = new THREE.BoxGeometry(g.w * 1.05, g.h * 0.16, g.w * 1.05).translate(0, g.h * 0.93, 0)
    list.push(paint(lid, g.c1, { snow: 0.3 }))
    const rib = g.pat === 0 ? g.c2 : g.c2
    list.push(paint(new THREE.BoxGeometry(g.w * 0.13, g.h * 1.02, g.w * 1.07).translate(0, g.h * 0.51, 0), rib, { metal: 0.5 }))
    list.push(paint(new THREE.BoxGeometry(g.w * 1.07, g.h * 1.02, g.w * 0.13).translate(0, g.h * 0.51, 0), rib, { metal: 0.5 }))
    bowGeometry(g.w * 0.42, g.c2).forEach((q) => list.push(q.translate(0, g.h * 1.03, 0)))
    list.forEach((q) => parts.push(q.applyMatrix4(m)))
  }
  const giftMesh = new THREE.Mesh(mergeGeometries(parts), propMaterial()); group.add(giftMesh)

  // ---------- boules ----------
  const list = heroBalls.map((h) => ({ p: h.b.clone(), r: h.r, color: lin(h.color), kind: h.kind, hero: true, face: h.kind > 3 ? Math.atan2(h.a.x - h.b.x, h.a.z - h.b.z) : null, string: Math.max(1.2, h.r * 1.4) }))
  const COLORS = [0xc4101c, 0xc4101c, 0xf0a52a, 0xf0a52a, 0x7d0a18, 0xf4e6d2, 0x0f7a55, 0x1c4fc4]
  const cand = tips.filter((t) => t.p.y > 5 && t.p.y < 58)
  let guard = 0
  while (list.length < tier.balls && guard++ < 4000) {
    const t = R.pick(cand), r = lerp(1.0, 0.42, t.p.y / 58) * R.range(0.8, 1.1)
    const p = t.p.clone(); p.y -= r + 0.35
    if (nearestOnPath(p, 6).d < r + 2.4) continue
    if (list.some((b) => b.p.distanceTo(p) < b.r + r + 0.8)) continue
    if (stations.some((s) => distToSegment(p, s.pos, s.msg) < r + 1.9)) continue
    list.push({ p, r, color: lin(R.pick(COLORS)), kind: R() < 0.55 ? 0 : R.pick([1, 2, 3]), hero: false, string: 0.5 })
  }
  list.forEach((b) => { b.ax = 0; b.az = 0; b.vx = 0; b.vz = 0; b.pivot = b.p.clone(); b.pivot.y += b.r + b.string; b.ph = b.face ?? R() * 6; b.now = b.p.clone() })
  const n = list.length
  const inst = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; group.add(m); return m }
  const cols = new Float32Array(n * 4); list.forEach((b, i) => cols.set([b.color.r, b.color.g, b.color.b, b.kind], i * 4))
  // une boule lointaine n'a pas besoin de 2 000 triangles
  const ballGeo = (a, b) => { const g = new THREE.SphereGeometry(1, a, b), at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iK', at); return g }
  const ballMat = material({
    uniforms: { uArt: { value: artAtlas() } },
    vertex: /* glsl */ `attribute vec4 iK; varying vec3 vP,vN,vO; varying vec4 vK;
      void main(){ vO=position; vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vK=iK; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `varying vec3 vP,vN,vO; varying vec4 vK; uniform samplerCube uEnv; uniform sampler2D uArt;
      #include <kit>
      void main(){
        vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float d=distance(cameraPosition,vP);
        vec3 col=vK.rgb; float k=vK.a, rough=0.;
        if(k>.5&&k<1.5){ rough=3.2; } // satinée
        else if(k>1.5&&k<2.5){ // pailletée
          float g=hash1(floor(vO*46.)); n=normalize(n+(vec3(g,hash1(floor(vO*46.)+3.),hash1(floor(vO*46.)+8.))-.5)*.75*smoothstep(26.,5.,d)); rough=2.; }
        else if(k>3.5){ rough=2.6; float u=fract(atan(vO.x,vO.z)/3.14159+.5), w=asin(clamp(vO.y,-1.,1.))/1.72+.5; col=(w>.004&&w<.996)?pow(texture2D(uArt,vec2((k-4.+clamp(u,.002,.998))/4.,w)).rgb,vec3(2.2)):vec3(.62,.36,.06); }
        else if(k>2.5){ float a=atan(vO.x,vO.z); float z=abs(fract(a*1.2732+ .5)-.5)*.34; float band=smoothstep(.022,.0,abs(abs(vO.y+z-.08)-.2)-.03); col=mix(col,vec3(1.,.78,.36),band); }
        vec3 r=reflect(-v,n); float fr=pow(1.-max(dot(n,v),0.),3.);
        vec3 env=textureCube(uEnv,r,rough).rgb;
        vec3 c=col*env*(1.75-.25*rough)+env*fr*.55;
        c+=col*baseLight(vP,n,.3)*mix(.28,.75,min(rough,1.));
        vec3 h=normalize(normalize(uGuideP-vP)+v); float dg=dot(uGuideP-vP,uGuideP-vP);
        c+=uGuideC*pow(max(dot(n,h),0.),rough>.5?26.:220.)*(rough>.5?.35:1.6)/(1.+.1*dg)*mix(vec3(1.),col*2.,.5);
        if(uVue>.01){ // vues de dehors : volume, ciel dans le vernis et guirlandes qui s'y reflètent
          float ha=n.y*.5+.5; c+=col*uTreeGlow*(.1+.42*ha*ha);
          vec3 ci=mix(vec3(.5,.17,.16),vec3(.13,.07,.22),clamp(r.y*1.4,0.,1.)); ci=mix(ci,mix(vec3(1.,.66,.42),vec3(.3,.5,.85),clamp(r.y*1.6,0.,1.)),uJour);
          c+=ci*mix(vec3(.55),col*1.3,.35)*(.1+1.1*fr)*step(-.1,r.y)*(rough>1.?.55:1.)*uVue;
          float a=atan(r.x,r.z), g=r.y*7.; float li=smoothstep(.2,.0,abs(fract(g)-.5)); float pt=smoothstep(.30,.0,length(vec2((fract(a*5.+floor(g)*.37)-.5)*1.4,(fract(g)-.5))));
          c+=vec3(1.5,.95,.42)*pt*li*uTreeGlow*(rough>1.?.35:1.5)*smoothstep(.75,.2,abs(r.y))*uVue;
          c+=uMoonC*pow(max(dot(r,uMoonDir),0.),rough>1.?18.:160.)*(rough>1.?.5:2.2)*uVue;
        } else c+=col*uTreeGlow*.45;
        gl_FragColor=vec4(withFog(c,d),1.); }`,
  })
  const ballMesh = inst(ballGeo(40, 26), ballMat), ballLoin = inst(ballGeo(16, 11), ballMat)
  const cap = mergeGeometries([paint(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 14).translate(0, 1.05, 0), 0xe0a838, { metal: 1 }), paint(new THREE.TorusGeometry(0.1, 0.022, 6, 14).translate(0, 1.22, 0), 0xe0a838, { metal: 1 })])
  const capMat = propMaterial(); capMat.vertexShader = capMat.vertexShader.replace('modelMatrix*vec4', 'instanceMatrix*vec4').replace('mat3(modelMatrix)', 'mat3(instanceMatrix)')
  const capMesh = inst(cap, capMat)
  const strGeo = paint(new THREE.CylinderGeometry(0.014, 0.014, 1, 4).translate(0, 0.5, 0), 0xd8a548)
  const strMesh = inst(strGeo, capMat)
  const o = new THREE.Object3D(), q = new THREE.Vector3()
  const e = new THREE.Euler(), mB = new Float32Array(n * 16), mS = new Float32Array(n * 16)
  const updateBalls = (t, dt, all, camera) => {
    for (let i = 0; i < n; i++) {
      const b = list[i]
      const idle = Math.sin(t * 0.8 + b.ph) * 0.018
      const act = Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.ax) + Math.abs(b.az) > 0.0004
      if (!act && !all && !b.hero) continue
      const L = b.string + b.r, w = 9 / L
      b.vx += (-w * b.ax - 0.9 * b.vx) * dt; b.vz += (-w * b.az - 0.9 * b.vz) * dt
      b.ax += b.vx * dt; b.az += b.vz * dt
      e.set(b.ax + idle, b.ph, b.az + idle * 0.7, 'XZY')
      o.position.copy(b.pivot); o.rotation.copy(e); o.scale.setScalar(1); o.updateMatrix()
      q.set(0, -L, 0).applyMatrix4(o.matrix); b.now.copy(q)
      o.position.copy(q); o.scale.setScalar(b.r); o.updateMatrix(); o.matrix.toArray(mB, i * 16)
      q.set(0, b.r * 1.2, 0); q.applyEuler(o.rotation).add(b.now)
      o.position.copy(q); o.scale.set(1, b.string, 1); o.updateMatrix(); o.matrix.toArray(mS, i * 16)
    }
    // on ne dessine que les boules devant la caméra et pas perdues dans le noir
    const c = camera?.position, f = camera?.getWorldDirection(q), far = 2.1 / U.uFogD.value
    let a = 0, l = 0, k = 0
    const met = (m, j, src, i) => { const d = m.instanceMatrix.array; for (let x = 0; x < 16; x++) d[j * 16 + x] = src[i * 16 + x] }
    for (let i = 0; i < n; i++) {
      const b = list[i]; let d = 0
      if (c) { const x = b.now.x - c.x, y = b.now.y - c.y, z = b.now.z - c.z; d = Math.hypot(x, y, z); if (d > far || x * f.x + y * f.y + z * f.z < d * 0.3 - b.r * 2) continue }
      const pres = d < b.r * 13, m = pres ? ballMesh : ballLoin, j = pres ? a++ : l++
      met(m, j, mB, i); m.geometry.attributes.iK.array.set(cols.subarray(i * 4, i * 4 + 4), j * 4)
      if (d < b.r * 45) { met(capMesh, k, mB, i); met(strMesh, k++, mS, i) }
    }
    ballMesh.count = a; ballLoin.count = l; capMesh.count = strMesh.count = k
    for (const m of [ballMesh, ballLoin, capMesh, strMesh]) m.instanceMatrix.needsUpdate = true
    ballMesh.geometry.attributes.iK.needsUpdate = ballLoin.geometry.attributes.iK.needsUpdate = true
  }
  updateBalls(0, 0.001, true)

  // ---------- clochettes, récades, gankogui et masque ----------
  const prof = [[0.001, 0.3], [0.09, 0.295], [0.15, 0.25], [0.175, 0.12], [0.19, -0.02], [0.225, -0.13], [0.285, -0.2], [0.28, -0.225], [0.24, -0.2], [0.17, -0.02], [0.12, 0.2], [0.001, 0.25]].map((a) => new THREE.Vector2(...a))
  const bellGeo = mergeGeometries([
    paint(new THREE.LatheGeometry(prof, 28), 0xf2b03c, { metal: 1 }),
    paint(new THREE.SphereGeometry(0.062, 10, 8).translate(0, -0.24, 0), 0xc98a2a, { metal: 1 }),
    paint(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4).translate(0, 0.42, 0), 0xc4101c),
    ...bowGeometry(0.22, 0xc4101c).map((g) => g.translate(0, 0.32, 0.03)),
  ])
  bellGeo.computeBoundingSphere()
  const mkSwing = (geo, p, extra) => { const m = new THREE.Mesh(geo, propMaterial()); const g = new THREE.Group(); g.position.copy(p); g.add(m); m.position.y = -0.3; g.position.y += 0.3; group.add(g); return { g, m, p, a: 0, v: 0, lit: 0, ...extra } }
  const face = Math.atan2(-stations[3].dir.x, -stations[3].dir.z)
  const bellItems = bells.map((b) => { const k = lerp(1.12, 0.86, b.i / 4); const it = mkSwing(bellGeo, b.p, { i: b.i, r: 0.32 }); it.g.rotation.y = face; it.g.scale.setScalar(k); return it })
  const gongGeo = gankoguiGeometry(), masqueGeo = masqueGeometry(), recades = [0, 1, 2].map(recadeGeometry)
  let nR = 0
  const caneItems = canes.map((c, i) => { const modele = c.kind ? 0 : nR++ % 3, it = mkSwing(c.kind === 'gong' ? gongGeo : c.kind === 'masque' ? masqueGeo : recades[modele], c.p, { i, r: 0.8, kind: c.kind ?? 'recade', modele }); it.g.rotation.y = Math.atan2(c.a.x - c.p.x, c.a.z - c.p.z) + (i % 2 ? 0.3 : -0.3); it.lean = c.kind ? 0 : i % 2 ? 0.16 : -0.16; if (c.kind) { const n = samples.reduce((m, q, j) => (q.distanceToSquared(c.a) < samples[m].distanceToSquared(c.a) ? j : m), 0); let j = n; while (j > 0 && samples[j].distanceTo(c.a) < 6) j--; it.g.rotation.y = Math.atan2(samples[j].x - c.p.x, samples[j].z - c.p.z) } /* tourné vers celui qui monte */ it.g.scale.setScalar(i >= canes.length - 2 ? 0.8 : 1); if (c.miroir) it.m.scale.x = -1; return it })

  // ---------- calebasses ajourées ----------
  const flakeGeo = calebasseGeometry(), corde = paint(new THREE.CylinderGeometry(0.016, 0.016, 2.6, 4).translate(0, 2.3, 0), 0xd8a548), cordeMat = propMaterial()
  const flakeItems = flakes.map((f) => { const m = new THREE.Mesh(flakeGeo, calebasseMaterial()); m.add(new THREE.Mesh(corde, cordeMat)); m.position.copy(f.b); m.scale.setScalar(f.r); m.rotation.y = Math.atan2(f.a.x - f.b.x, f.a.z - f.b.z); group.add(m); return { m, base: m.rotation.y, spin: 0, p: f.b, r: f.r } })

  // ---------- étoile ----------
  const star = new THREE.Group(); star.position.copy(STAR)
  {
    const P = [], N = 5
    for (let i = 0; i < N * 2; i++) { const a = (i / (N * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.92 : 2.15; P.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)) }
    const v = []
    for (const z of [0.62, -0.62]) for (let i = 0; i < N * 2; i++) { const a = P[i], b = P[(i + 1) % (N * 2)]; const c = new THREE.Vector3(0, 0, z); (z > 0 ? [c, a, b] : [c, b, a]).forEach((q) => v.push(q.x, q.y, q.z)) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2))
    const geo = mergeGeometries([paint(g, 0xffc24a, { metal: 1 }), paint(new THREE.CylinderGeometry(0.16, 0.3, 1.5, 10).translate(0, -1.75, 0), 0xd89a2c, { metal: 1 })])
    star.mat = propMaterial(); star.mat.uniforms.uLit.value = 0.12
    star.mesh = new THREE.Mesh(geo, star.mat); star.add(star.mesh)
    star.glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 }, uSize: { value: 9 } },
      vertex: `varying vec2 vU; uniform float uSize; void main(){ vU=position.xy; vec4 mv=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); mv.xyz+=normalize(-mv.xyz)*1.6; mv.xy+=position.xy*uSize; gl_Position=projectionMatrix*mv; }`,
      fragment: `varying vec2 vU; uniform float uOn; uniform float uTime; void main(){ float r=length(vU); if(r>1.) discard; float a=atan(vU.x,vU.y);
        float ray=pow(abs(cos(a*2.5)),40.)*.5+pow(abs(cos(a*2.5+1.5708)),90.)*.22+pow(abs(sin(a*8.+uTime*.2)),14.)*.1;
        float g=exp(-r*7.)*1.5+exp(-r*2.6)*.16+ray*exp(-r*3.4)*.9; gl_FragColor=vec4(vec3(1.,.74,.36)*g*uOn*(1.-smoothstep(.7,1.,r)),1.); }`,
    })); star.glow.renderOrder = 23; star.glow.frustumCulled = false
    star.add(star.glow)
  }
  group.add(star)

  group.traverse((m) => m.layers.enable(2))
  star.glow.layers.set(0)

  // ---------- reflets : une face de cube par image ----------
  const rt = new THREE.WebGLCubeRenderTarget(tier.env, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  U.uEnv.value = rt.texture
  const cube = new THREE.CubeCamera(0.4, 400, rt); cube.layers.set(2)
  cube.children.forEach((c) => c.layers.set(2))
  cube.coordinateSystem = renderer.coordinateSystem; cube.updateCoordinateSystem()
  let faceI = 0
  const captureFace = (p, hide) => {
    if (faceI === 0) { cube.position.copy(p); cube.updateMatrixWorld() }
    ballMesh.visible = ballLoin.visible = capMesh.visible = !hide
    rt.texture.generateMipmaps = faceI === 5
    const env = U.uEnv.value; U.uEnv.value = null // pas de lecture de la cible pendant l'écriture
    renderer.setRenderTarget(rt, faceI); renderer.autoClear = true; renderer.render(scene, cube.children[faceI]); renderer.setRenderTarget(null)
    U.uEnv.value = env
    ballMesh.visible = ballLoin.visible = capMesh.visible = true
    faceI = (faceI + 1) % 6
    return faceI === 0
  }
  return { group, balls: list, ballMesh, updateBalls, bellItems, caneItems, flakeItems, star, captureFace, giftMesh }
}

// ---------- Particules : étincelles, poudreuse ----------
export function buildParticles(n = 420) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2))
  const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)
  A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = n
  const mesh = new THREE.Mesh(g, material({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertex: `attribute vec4 iA,iB; varying vec2 vU; varying vec4 vC; void main(){ vU=position.xy; vC=iB; vec4 mv=viewMatrix*vec4(iA.xyz,1.); mv.xy+=position.xy*iA.w; gl_Position=projectionMatrix*mv; }`,
    fragment: `varying vec2 vU; varying vec4 vC; void main(){ float r=length(vU); if(r>1.||vC.a<.004) discard; float s=1.-r; gl_FragColor=vec4(vC.rgb*vC.a*s*s*(1.+3.*pow(s,6.)),1.); }`,
  })); mesh.frustumCulled = false; mesh.renderOrder = 24
  const P = Array.from({ length: n }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0.05, c: [1, 1, 1], g: 0, drag: 1 }))
  let k = 0
  return { mesh,
    emit(p, v, { s = 0.05, c = [1.6, 1, 0.45], life = 1.2, g = -0.6, drag = 1.2 } = {}) { const q = P[k]; k = (k + 1) % n; q.p.copy(p); q.v.copy(v); q.s = s; q.c = c; q.life = q.max = life * (0.7 + Math.random() * 0.6); q.g = g; q.drag = drag },
    burst(p, count, sp, o) { const v = new THREE.Vector3(); for (let i = 0; i < count; i++) { v.randomDirection().multiplyScalar(sp * (0.3 + Math.random())); this.emit(p, v, o) } },
    update(dt) {
      const a = A.array, b = B.array
      for (let i = 0; i < n; i++) {
        const q = P[i]
        if (q.life > 0) { q.life -= dt; q.v.multiplyScalar(Math.exp(-q.drag * dt)); q.v.y += q.g * dt; q.p.addScaledVector(q.v, dt) }
        const t = Math.max(0, q.life / q.max)
        a[i * 4] = q.p.x; a[i * 4 + 1] = q.p.y; a[i * 4 + 2] = q.p.z; a[i * 4 + 3] = t > 0 ? q.s : 0
        b[i * 4] = q.c[0]; b[i * 4 + 1] = q.c[1]; b[i * 4 + 2] = q.c[2]; b[i * 4 + 3] = Math.min(1, t * 2) * Math.min(1, (1 - t) * 10)
      }
      A.needsUpdate = B.needsUpdate = true
    } }
}
