import * as THREE from 'three'
import { U, BULB_W, rng, clamp, smooth, material } from './core.js'
import { STAR, treeR, H, levelOfY, samples, stations, pushFromPath, distToSegment, PATH_LEN } from './path.js'

const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k)
const WARM = C(0xffa94a)
// Une teinte dominante par niveau, le blanc chaud fait le lien.
const PALETTE = [
  [C(0xff9a3c), C(0xffb65c), C(0xff7a2a)],
  [C(0xffa040), C(0xff2a1c), C(0xffc060), C(0xff3a20)],
  [C(0xffae48), C(0xff2f5e), C(0x24e08a), C(0x2f8cff), C(0xffc23a)],
  [C(0xff5a86), C(0xffd0b0), C(0xff2c3c), C(0xffa95a)],
  [C(0xffe2b0), C(0x8fb8ff), C(0xfff0d8), C(0xffb84a)],
  [C(0xffc860), C(0xffe6b0), C(0xffb040)],
]

export function buildBulbs(tier) {
  const R = rng(512)
  const pos = [], col = [], level = [], phase = [], size = [], inter = []
  const wires = []
  const p = new THREE.Vector3()
  const add = (v, sz, it = 0) => {
    const l = levelOfY(v.y), c = R() < 0.42 ? WARM : R.pick(PALETTE[l])
    pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); level.push(l); phase.push(R() * 6.28); size.push(sz); inter.push(it)
  }
  // 1. guirlande posée sur la surface du sapin, vue de loin à la révélation
  {
    let y = 6.6, th = 0, line = [], acc = 0
    while (y < H - 0.6) {
      const r = treeR(y) * 0.95 + 0.3
      p.set(Math.sin(th) * r, y - 0.55 * Math.abs(Math.sin(th * 4.5)) + 0.3 * Math.sin(th * 2.3), Math.cos(th) * r)
      pushFromPath(p, 2.3)
      const st0 = stations.some((s) => distToSegment(p, s.pos, s.msg) < 1.9)
      if (st0) { if (line.length > 3) wires.push(line); line = [] } else { if (line.length && line.at(-1).distanceTo(p) > 1.3) { if (line.length > 3) wires.push(line); line = [] } line.push(p.clone()) }
      const st = 0.42
      acc += st
      if (acc > tier.bulbGap && !st0) { acc = 0; add(p.clone().add(new THREE.Vector3(0, -0.12, 0)), 0.13) }
      th += st / Math.max(r, 0.6)
      y += (st / Math.max(r, 0.6)) * (3.7 / (Math.PI * 2)) * (0.55 + 0.45 * smooth(0, 14, r))
    }
    wires.push(line)
  }
  // 2. guirlandes qui s'enroulent autour du passage ; trois brins entremêlés au niveau 3
  const strand = (u0, u1, rad, turns, ph, gap, sz, it) => {
    const line = [], n = Math.ceil(((u1 - u0) * PATH_LEN) / 0.3)
    const f = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Vector3()
    let acc = R() * gap
    for (let i = 0; i <= n; i++) {
      const u = u0 + (u1 - u0) * (i / n)
      const k = Math.round(u * (samples.length - 1)), a = samples[Math.max(0, k - 1)], b = samples[Math.min(samples.length - 1, k + 1)]
      c.copy(a).lerp(b, 0.5); f.copy(b).sub(a).normalize(); s.crossVectors(f, up).normalize()
      const an = ph + (u - u0) * PATH_LEN * turns * 0.1 + Math.sin(i * 0.11 + ph) * 0.6
      const rr = rad * (1 + 0.16 * Math.sin(i * 0.23 + ph * 3))
      p.copy(c).addScaledVector(s, Math.cos(an) * rr).addScaledVector(up, Math.sin(an) * rr * 0.92)
      if (stations.some((q) => Math.abs(q.pos.y - p.y) < 4 && distToSegment(p, q.pos, q.msg) < 1.95)) { if (line.length > 3) wires.push(line.splice(0)); else line.length = 0; continue }
      line.push(p.clone())
      acc += 0.3
      if (acc > gap) { acc = 0; add(p.clone().add(new THREE.Vector3(0, -0.1, 0)), sz * R.range(0.9, 1.1), it) }
    }
    if (line.length > 3) wires.push(line)
  }
  const uy = (y) => samples.findIndex((s) => s.y >= y) / (samples.length - 1)
  strand(uy(4.2), uy(49.5), 1.95, 3.2, 0.6, 1.15, 0.085, 0)
  strand(uy(18), uy(28.2), 1.75, 5.2, 2.6, 0.8, 0.15, 1)
  strand(uy(18.6), uy(27.8), 1.9, -4.4, 4.4, 0.85, 0.15, 1)
  // la pelote du niveau 3 : deux boucles emmêlées autour du ruban, à portée de main
  {
    const s = stations[2]
    for (const [rx, ry, z, ph] of [[2.5, 1.5, 0.55, 0], [3.0, 1.85, 0.95, 1.1]]) {
      const line = []
      let acc = 0
      for (let i = 0; i <= 150; i++) {
        const a = (i / 150) * 6.283 + ph, w = 1 + 0.13 * Math.sin(a * 5 + ph) + 0.06 * Math.sin(a * 11)
        p.copy(s.msg).addScaledVector(s.right, Math.cos(a) * rx * w).addScaledVector(s.dir, z + 0.3 * Math.sin(a * 4 + ph)); p.y += Math.sin(a) * ry * w
        if (line.length) acc += line.at(-1).distanceTo(p)
        line.push(p.clone())
        if (acc > 0.62) { acc = 0; add(p.clone().add(new THREE.Vector3(0, -0.1, 0)), 0.125 * R.range(0.9, 1.12), 1) }
      }
      wires.push(line)
    }
  }
  // éclats épars dans l'épaisseur, pour que tout le sapin scintille
  for (let i = 0; i < tier.scatter; i++) {
    const y = 6.5 + 53 * Math.pow(R(), 1.35), a = R() * 6.283, r = treeR(y) * R.range(0.72, 0.99)
    p.set(Math.sin(a) * r, y, Math.cos(a) * r); pushFromPath(p, 2.6)
    if (!stations.some((s) => distToSegment(p, s.pos, s.msg) < 2)) add(p, 0.1)
  }
  // 3. quelques lampions au pied, parmi les cadeaux
  for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = R.range(5, 16); p.set(Math.sin(a) * r, 0.16, Math.cos(a) * r); if (!samples.slice(0, 160).some((s) => s.distanceTo(p) < 2)) add(p, 0.1) }

  const count = Math.min(level.length, BULB_W)
  const tex = new Float32Array(BULB_W * 2 * 4)
  for (let i = 0; i < count; i++) tex.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 1], i * 4)
  const texture = new THREE.DataTexture(tex, BULB_W, 2, THREE.RGBAFormat, THREE.FloatType)
  texture.needsUpdate = true
  U.uBulbs.value = texture
  const on = new Float32Array(count), touch = new Float32Array(count)

  const group = new THREE.Group()
  const inst = (g) => {
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(pos.slice(0, count * 3)), 3))
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(size.slice(0, count)), 1))
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(col.slice(0, count * 3)), 3))
    const at = new THREE.InstancedBufferAttribute(on, 1); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iO', at)
    g.instanceCount = count
    return at
  }
  // l'ampoule en verre
  const bg = new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, 10, 8))
  const at1 = inst(bg)
  const bulbMesh = new THREE.Mesh(bg, material({
    vertex: /* glsl */ `attribute vec3 iP,iC; attribute float iS,iO; varying vec3 vN,vP,vC; varying float vO,vH;
      void main(){ vN=normal; vH=position.y; vec3 q=position*iS*vec3(1.,1.45,1.); vP=iP+q; vC=iC; vO=iO; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragment: /* glsl */ `varying vec3 vN,vP,vC; varying float vO,vH;
      #include <kit>
      void main(){
        vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float f=pow(1.-max(dot(n,v),0.),2.);
        vec3 glass = vC*.05*baseLight(vP,n,.4)+ f*.12*ambient(reflect(-v,n)) + uGuideC*pow(max(dot(n,normalize(normalize(uGuideP-vP)+v)),0.),60.)*.25;
        vec3 c = mix(glass, mix(vC*3.4+.5, vC*1.7, f), vO);
        c = mix(c, vec3(.05,.045,.03), smoothstep(.72,.8,vH));
        gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),1.); }`,
  }))
  bulbMesh.frustumCulled = false; bulbMesh.layers.enable(2)
  // halo / bokeh : le disque grandit quand l'ampoule est hors de la zone de netteté
  const hg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2))
  const at2 = inst(hg)
  const halo = new THREE.Mesh(hg, material({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uHalo: { value: 1 }, uBokeh: { value: 1 } },
    vertex: /* glsl */ `attribute vec3 iP,iC; attribute float iS,iO; varying vec2 vU; varying vec3 vC; varying float vB; uniform float uFocus,uHalo,uBokeh;
      #include <kit>
      void main(){
        vU=position.xy; vec4 mv=viewMatrix*vec4(iP,1.); float d=length(mv.xyz);
        float coc=clamp(abs(d-uFocus)/d,0.,1.); coc=smoothstep(.25,1.,coc)*uBokeh; vB=coc;
        float s=iS*mix(5.5+d*.085, 5.+d*.17, coc)*uHalo;
        float fade=smoothstep(.5,1.8,d);
        vC=iC*iO*fade*(1.-fogAmount(d)*.82)*mix(.55,.34,coc);
        mv.xyz += normalize(-mv.xyz)*min(.5,d*.3);
        mv.xy+=position.xy*s*step(.01,iO); gl_Position=projectionMatrix*mv; }`,
    fragment: /* glsl */ `varying vec2 vU; varying vec3 vC; varying float vB; uniform float uJour;
      void main(){ float r=length(vU); if(r>1.) discard;
        float g=exp(-r*r*5.5)*(1.-r); g*=1.5; float disc=smoothstep(1.,.9,r)*(.55+.45*r*r)*.42;
        gl_FragColor=vec4(vC*mix(g,disc,vB*.85)*mix(1.,.55,uJour),1.); }`,
  }))
  halo.frustumCulled = false; halo.renderOrder = 20; halo.layers.enable(2)

  // fils
  const wp = [], wi = [], wn = []
  for (const line of wires) {
    const b = wp.length / 3
    line.forEach((q) => { for (let e = 0; e < 3; e++) { const a = (e / 3) * 6.283; wp.push(q.x + Math.cos(a) * 0.022, q.y + Math.sin(a) * 0.022, q.z + Math.cos(a) * 0.022); wn.push(Math.cos(a), Math.sin(a), 0) } })
    for (let i = 0; i < line.length - 1; i++) for (let e = 0; e < 3; e++) { const e2 = (e + 1) % 3, o = b + i * 3; wi.push(o + e, o + e2, o + e + 3, o + e2, o + e2 + 3, o + e + 3) }
  }
  const wg = new THREE.BufferGeometry()
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(wn, 3)); wg.setIndex(wi)
  const wire = new THREE.Mesh(wg, material({
    side: THREE.DoubleSide,
    vertex: `varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragment: `varying vec3 vP,vN;
    #include <kit>
    void main(){ vec3 c=vec3(.02,.05,.03)*baseLight(vP,normalize(vN),.5)*2.; gl_FragColor=vec4(withFog(c,distance(cameraPosition,vP)),1.); }`,
  }))
  group.add(bulbMesh, halo, wire)

  const lit = Array.from({ length: 6 }, () => null) // {t, o}
  let finale = null
  const light = (l, t, origin) => { if (!lit[l]) { lit[l] = { t, o: origin.clone() }; return true } return false }

  function update(t, dt, twinkle, level3Open) {
    const row = BULB_W * 4
    for (let i = 0; i < count; i++) {
      const L = lit[level[i]]
      let v = 0
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
      if (L && !(inter[i] && level3Open)) {
        const d = Math.hypot(x - L.o.x, y - L.o.y, z - L.o.z)
        const k = t - L.t - d / 11
        v = k <= 0 ? 0 : Math.min(1, k * 2.4) * (1 + 1.3 * Math.exp(-k * 2.2))
      }
      v = Math.max(v, touch[i])
      if (v > 0) v *= 1 + twinkle * 0.3 * Math.sin(t * (1.1 + (phase[i] % 1) * 1.6) + phase[i])
      if (finale !== null && v > 0) {
        const k = t - finale - (STAR.y - y) / 24
        if (k > 0) v *= 1.25 + 2.2 * Math.exp(-k * 1.6)
      }
      on[i] = v
      const o = row + i * 4
      tex[o] = col[i * 3] * v * 2.3; tex[o + 1] = col[i * 3 + 1] * v * 2.3; tex[o + 2] = col[i * 3 + 2] * v * 2.3
    }
    at1.needsUpdate = at2.needsUpdate = true
    texture.needsUpdate = true
  }
  return { group, count, pos, level, inter, touch, on, light, lit, update, halo, startFinale: (t) => { finale = t }, get finale() { return finale } }
}
