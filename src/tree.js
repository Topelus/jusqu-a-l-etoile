import * as THREE from 'three'
import { U, BULB_W, rng, clamp, lerp, smooth, material } from './core.js'
import { H, treeR, pushFromPath, nearestOnPath, stations, distToSegment, samples } from './path.js'

// ---------- Géométrie d'un rameau : aiguilles réelles, trois niveaux de détail ----------
const UP = new THREE.Vector3(0, 1, 0)
function sprigGeometry(lod) {
  const R = rng(7 + lod)
  const pos = [], nor = [], tip = [], idx = []
  const cfg = [
    { gap: 0.05, per: 3, len: 0.36, w: 0.03, twigs: 8 },
    { gap: 0.105, per: 2, len: 0.4, w: 0.058, twigs: 7 },
    { gap: 0.26, per: 2, len: 0.55, w: 0.17, twigs: 5 },
    { gap: 0.52, per: 2, len: 0.72, w: 0.34, twigs: 3 },
  ][lod]
  const push = (p, n, t) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); tip.push(t); return pos.length / 3 - 1 }
  const a = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3(), wv = new THREE.Vector3()

  const twig = (from, dir, length, droop) => {
    side.crossVectors(UP, dir).normalize()
    up.crossVectors(dir, side).normalize()
    const s = side.clone(), u = up.clone()
    // bois
    if (lod < 2) {
      const r = lod === 0 ? 0.028 : 0.034
      const ring = []
      for (let e = 0; e < 2; e++) {
        for (let k = 0; k < 3; k++) {
          const an = (k / 3) * Math.PI * 2, rr = r * (e ? 0.4 : 1)
          n.copy(s).multiplyScalar(Math.cos(an)).addScaledVector(u, Math.sin(an))
          a.copy(from).addScaledVector(dir, length * e).addScaledVector(n, rr); a.y -= droop * e
          ring.push(push(a, n, -1))
        }
      }
      for (let k = 0; k < 3; k++) { const k2 = (k + 1) % 3; idx.push(ring[k], ring[k2], ring[k + 3], ring[k2], ring[k2 + 3], ring[k + 3]) }
    }
    const count = Math.ceil(length / cfg.gap)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      for (let k = 0; k < cfg.per; k++) {
        const sgn = (i + k) % 2 ? 1 : -1
        // les aiguilles partent surtout sur les côtés et vers le haut
        const phi = k === 2 ? Math.PI / 2 + R.range(-0.7, 0.7) : (sgn > 0 ? 0 : Math.PI) + sgn * R.range(-0.25, 0.75)
        const fwd = lerp(0.45, 1.25, t * t) + R.range(-0.1, 0.1)
        d.copy(dir).multiplyScalar(fwd).addScaledVector(s, Math.cos(phi)).addScaledVector(u, Math.sin(phi)).normalize()
        const L = cfg.len * lerp(1, 0.72, Math.abs(t - 0.4) * 1.4) * R.range(0.85, 1.12)
        a.copy(from).addScaledVector(dir, length * t); a.y -= droop * t * t
        wv.crossVectors(d, u).normalize(); if (wv.lengthSq() < 0.01) wv.copy(s)
        n.crossVectors(wv, d).normalize(); if (n.y < 0) n.negate(); n.addScaledVector(d, 0.35).normalize()
        const w = cfg.w
        if (lod === 0) {
          const i0 = push(q.copy(a).addScaledVector(wv, -w * 0.3), n, 0)
          const i1 = push(q.copy(a).addScaledVector(d, L * 0.55).addScaledVector(wv, w * 0.55), n, 0.6)
          const i2 = push(q.copy(a).addScaledVector(d, L * 0.45).addScaledVector(wv, -w * 0.55), n, 0.5)
          q.copy(a).addScaledVector(d, L); q.y += 0.02
          const i3 = push(q, n, 1)
          idx.push(i0, i1, i2, i2, i1, i3)
        } else {
          const i0 = push(q.copy(a).addScaledVector(wv, w * 0.55), n, 0.05)
          const i1 = push(q.copy(a).addScaledVector(wv, -w * 0.55), n, 0.05)
          const i2 = push(q.copy(a).addScaledVector(d, L), n, 1)
          idx.push(i0, i1, i2)
        }
      }
    }
  }
  const dir = new THREE.Vector3(0, 0.02, 1).normalize()
  twig(new THREE.Vector3(0, 0, 0), dir, 2.6, 0.16)
  for (let i = 0; i < cfg.twigs; i++) {
    const f = i / cfg.twigs, z = 0.3 + f * 1.75, sgn = i % 2 ? 1 : -1
    const an = 0.85 - f * 0.18
    twig(new THREE.Vector3(0, -0.06 * f, z), new THREE.Vector3(Math.sin(an) * sgn, 0.05, Math.cos(an)).normalize(), lerp(1.3, 0.62, f), 0.12)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1))
  g.setIndex(idx)
  return g
}

const foliageMat = () => material({
  side: THREE.DoubleSide,
  vertex: /* glsl */ `
    attribute float tip; attribute vec4 iA, iB, iC;
    uniform highp sampler2D uBulbs;
    varying vec3 vCol;
    #include <kit>
    vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
    void main(){
      vec3 n = rot(iB, normal);
      vec3 l = rot(iB, position*iA.w);
      vec3 p = l + iA.xyz;
      float along = position.z*.38;
      p.y += sin(uTime*.9+iA.x*.55+iA.z*.45)*.045*along*uWind;
      p.x += sin(uTime*.7+iA.y*.8)*.03*along*uWind;
      float ao = floor(iC.z)/100., tint = fract(iC.z);
      float t = max(tip,0.);
      vec3 alb = mix(vec3(.012,.045,.026), vec3(.06,.17,.075), t);
      alb = mix(alb, alb*vec3(1.5,1.25,.7), tint*.55);
      alb = mix(alb, vec3(.05,.03,.018), step(tip,-.5));
      float occ = ao*mix(.35,1.,t)*(.72+.28*along);
      float sn = iC.w*smoothstep(-.1,.75,n.y+ (tint-.5)*.5)*step(-.5,tip);
      alb = mix(alb, vec3(.46,.3,.14), sn*.9);
      vec3 lit = baseLight(p,n,.55);
      int ia = int(mod(iC.x+.5,1024.)), ib = int(iC.x/1024.);
      vec3 pa = texelFetch(uBulbs, ivec2(ia,0),0).xyz, ca = texelFetch(uBulbs, ivec2(ia,1),0).xyz;
      lit += pointLight(p,n,pa,ca,1.1,.75);
      #ifdef TWO
      vec3 pb = texelFetch(uBulbs, ivec2(ib,0),0).xyz, cb = texelFetch(uBulbs, ivec2(ib,1),0).xyz;
      lit += pointLight(p,n,pb,cb,1.1,.75);
      #endif
      // reflet satiné sur les aiguilles
      vec3 v = normalize(cameraPosition-p);
      vec3 hg = normalize(normalize(uGuideP-p)+v);
      float dg = distance(uGuideP,p);
      float sp = pow(max(dot(n,hg),0.),22.)*.09*t;
      vec3 c = alb*lit*occ*3.1 + uGuideC*sp/(1.+.16*dg*dg);
      c += alb*uTreeGlow*vec3(1.,.72,.42)*ao;
      vec4 mv = viewMatrix*vec4(p,1.);
      vCol = withFog(c, length(mv.xyz));
      gl_Position = projectionMatrix*mv;
    }`,
  fragment: `varying vec3 vCol; void main(){ gl_FragColor=vec4(vCol,1.); }`,
})

// ---------- Construction de l'arbre ----------
export function buildTree(tier, bulbs, keepouts) {
  const R = rng(2026)
  const D = tier.density
  const S = [] // rameaux
  const wood = { pos: [], nor: [], idx: [] }
  const tips = [] // bouts de branches, pour y pendre les décorations

  const corridors = stations.map((s) => [s.pos, s.msg])
  const blocked = (p, r) => corridors.some(([a, b]) => Math.abs(p.y - a.y) < 4 && distToSegment(p, a, b) < r) ||
    keepouts.some((k) => Math.abs(p.y - k.b.y) < 5 && (p.distanceTo(k.b) < k.r + r * 0.45 || distToSegment(p, k.a, k.b) < r * 0.62))

  const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), m4 = new THREE.Matrix4(), quat = new THREE.Quaternion()
  const addSprig = (p, dir, scale, ao, force) => {
    const c = p.clone().addScaledVector(dir, 1.3 * scale)
    const c0 = c.clone()
    pushFromPath(c, 2.05)
    p = p.clone().add(c).sub(c0)
    const end = p.clone().addScaledVector(dir, 2.7 * scale)
    let hidden = 0
    if (nearestOnPath(end, 2).d < 1.25 || nearestOnPath(p, 2).d < 1.25) hidden = 1
    if (blocked(c, 1.85) || blocked(end, 1.5) || blocked(p, 1.5) || corridors.some(([, m]) => c.distanceTo(m) < 2.7 || end.distanceTo(m) < 2.15 || p.distanceTo(m) < 2.15)) hidden = 1
    if (p.y < 3.4 && !force) p.y = 3.4 + R() * 0.8
    bz.copy(dir).normalize()
    by.set(R.range(-0.25, 0.25), 1, R.range(-0.25, 0.25))
    bx.crossVectors(by, bz).normalize(); by.crossVectors(bz, bx).normalize()
    m4.makeBasis(bx, by, bz); quat.setFromRotationMatrix(m4)
    R() // garde la même suite de tirages, donc le même sapin
    R()
    S.push({ x: p.x, y: p.y, z: p.z, s: scale, qx: quat.x, qy: quat.y, qz: quat.z, qw: quat.w, ao, tint: R() * 0.98, snow: 0 * R(), hidden, cx: c.x, cy: c.y, cz: c.z, kick: 0 })
  }

  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  let y0 = 8.6, whorl = 0
  while (y0 < H - 2.2) {
    const k = y0 / H
    const a = lerp(0.04, 0.5, k), b = lerp(0.34, 0.24, k), c = lerp(0.12, 0.06, k)
    let L = treeR(y0)
    for (let i = 0; i < 4; i++) L = treeR(y0 + L * (a - b + c) * 0.9)
    L = Math.max(L, 1.2)
    const n = Math.round((6.5 + L * 0.62) * tier.boughs)
    const off = whorl * 2.39996
    for (let j = 0; j < n; j++) {
      const th = off + ((j + R.range(-0.22, 0.22)) / n) * Math.PI * 2
      const len = L * R.range(0.88, 1.06)
      const o = V(Math.sin(th), 0, Math.cos(th)), sd = V(Math.cos(th), 0, -Math.sin(th))
      const curl = R.range(-0.5, 0.5) * 0.12
      const jy = y0 + R.range(-0.5, 0.5)
      const axis = (s) => { const r = 0.25 + len * s; return V(0, 0, 0).addScaledVector(o, r).addScaledVector(sd, curl * r * s).setY(jy + len * (a * s - b * s * s + c * s ** 4)) }
      const tan = (s) => axis(s + 0.02).sub(axis(s - 0.02)).normalize()

      // bois de la branche
      const segs = Math.max(5, Math.round(len / 0.75)), base = wood.pos.length / 3
      const line = Array.from({ length: segs + 1 }, (_, i) => { const p = axis((i / segs) * 0.97); pushFromPath(p, 2.0); return p })
      for (let k = 0; k < 4; k++) for (let i = 1; i < segs; i++) line[i].lerp(line[i - 1].clone().add(line[i + 1]).multiplyScalar(0.5), 0.5)
      for (let i = 0; i <= segs; i++) {
        const s = i / segs, p = line[i]
        const cut = blocked(p, 2.0) || corridors.some(([, m]) => p.distanceTo(m) < 2.75) || nearestOnPath(p, 2.5).d < 1.35
        const rad = cut ? 0 : lerp(0.1 + len * 0.013, 0.03, s)
        for (let e = 0; e < 5; e++) {
          const an = (e / 5) * Math.PI * 2
          const nx = sd.x * Math.cos(an), ny = Math.sin(an), nz = sd.z * Math.cos(an)
          wood.pos.push(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad); wood.nor.push(nx, ny, nz)
        }
      }
      for (let i = 0; i < segs; i++) for (let e = 0; e < 5; e++) {
        const e2 = (e + 1) % 5, i0 = base + i * 5
        wood.idx.push(i0 + e, i0 + e2, i0 + e + 5, i0 + e2, i0 + e2 + 5, i0 + e + 5)
      }

      // éventail de rameaux
      const step = 0.95 / D
      const cnt = Math.max(3, Math.round((len * 0.8) / step))
      for (let i = 0; i < cnt; i++) {
        const s = lerp(0.2, 0.97, (i + R() * 0.5) / cnt)
        const p = axis(s), t = tan(s)
        const wide = len * 0.27 * Math.pow(1 - s, 0.8) * smooth(0.1, 0.4, s)
        const ao = lerp(0.22, 1, Math.pow(s, 1.5))
        for (const sg of i % 2 ? [1, -1] : [-1, 1]) {
          const lat = V(0, 0, 0).addScaledVector(sd, sg)
          const d = t.clone().multiplyScalar(0.78).addScaledVector(lat, 0.72 + R.range(-0.15, 0.15)); d.y += R.range(-0.16, 0.2) ; d.normalize()
          for (let w = 0; w <= wide; w += 1.55 / D) {
            const q = p.clone().addScaledVector(d, w); q.y -= w * w * 0.018 + R.range(-0.12, 0.12)
            addSprig(q, d.clone().addScaledVector(t, w * 0.05).normalize(), R.range(0.78, 1.08) * Math.min(1, 0.55 + len * 0.09), ao * lerp(1, 0.9, w / 5))
          }
        }
      }
      const e = axis(0.93)
      addSprig(e, tan(0.95), Math.min(1.05, 0.55 + len * 0.09), 1)
      tips.push({ p: axis(0.96), th, len })
    }
    y0 += lerp(1.75, 0.98, k)
    whorl++
  }
  // la cime
  for (let i = 0; i < 26; i++) {
    const y = lerp(H - 3.4, H + 0.6, i / 26), th = i * 2.4, up = lerp(0.35, 1.8, i / 26)
    addSprig(V(0, y, 0), V(Math.sin(th), up, Math.cos(th)).normalize(), lerp(0.62, 0.42, i / 26), 0.9, true)
  }

  // Chaque rameau connaît ses deux ampoules les plus proches : la lumière des guirlandes l'éclaire vraiment.
  const rows = Array.from({ length: 24 }, () => []) // ampoules rangées par tranches de 3 unités
  for (let i = 0; i < bulbs.count; i++) rows[clamp(Math.floor(bulbs.pos[i * 3 + 1] / 3), 0, 23)].push(i)
  const near = rows.map((_, r) => rows.slice(Math.max(0, r - 1), r + 2).flat())
  for (const s of S) {
    let d0 = 1e9, d1 = 1e9, i0 = 0, i1 = 0
    for (const i of near[clamp(Math.floor(s.cy / 3), 0, 23)]) {
      const dy = bulbs.pos[i * 3 + 1] - s.cy
      const dx = bulbs.pos[i * 3] - s.cx, dz = bulbs.pos[i * 3 + 2] - s.cz
      const d = dx * dx + dy * dy + dz * dz
      if (d < d0) { d1 = d0; i1 = i0; d0 = d; i0 = i } else if (d < d1) { d1 = d; i1 = i }
    }
    s.b = i0 + i1 * BULB_W
  }

  const group = new THREE.Group()
  // ---------- LOD : tri par image, trois appels de dessin pour tout le feuillage ----------
  const mat = foliageMat()
  if (tier.twoBulbs) mat.defines = { TWO: 1 }
  const lods = [0, 1, 2, 3].map((l) => {
    const g = sprigGeometry(l)
    const mk = () => { const at = new THREE.InstancedBufferAttribute(new Float32Array(S.length * 4), 4); at.setUsage(THREE.DynamicDrawUsage); return at }
    const A = mk(), B = mk(), C = mk()
    g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iC', C)
    g.instanceCount = 0
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false
    group.add(mesh)
    return { g, A, B, C, n: 0, mesh, tris: g.index.count / 3 }
  })
  const put = (lod, s, scale) => {
    const o = lod.n * 4, A = lod.A.array, B = lod.B.array, C = lod.C.array
    A[o] = s.x; A[o + 1] = s.y - s.kick; A[o + 2] = s.z; A[o + 3] = s.s * scale
    B[o] = s.qx; B[o + 1] = s.qy; B[o + 2] = s.qz; B[o + 3] = s.qw
    C[o] = s.b; C[o + 1] = 0; C[o + 2] = Math.floor(s.ao * 100) + s.tint; C[o + 3] = s.snow
    lod.n++
  }
  const flush = (list) => {
    for (const l of list) {
      l.g.instanceCount = l.n
      l.mesh.visible = l.n > 0
      for (const at of [l.A, l.B, l.C]) { at.clearUpdateRanges(); at.addUpdateRange(0, l.n * 4); at.needsUpdate = true }
    }
  }
  const pv = new THREE.Matrix4(), fr = new THREE.Frustum()
  const cx = Float32Array.from(S, (s) => s.cx), cy = Float32Array.from(S, (s) => s.cy), cz = Float32Array.from(S, (s) => s.cz)
  const stats = { near: 0, mid: 0, far: 0, tris: 0, total: S.length }

  function update(camera, reveal) {
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pv)
    const cp = camera.position
    const maxD = 1.95 / U.uFogD.value
    const [l0, l1, l2, l3] = lods; l0.n = l1.n = l2.n = l3.n = 0
    const n0 = tier.lod[0] ** 2, n1 = tier.lod[1] ** 2, m2 = maxD * maxD, n3 = tier.lod[1] * 2.4, n2 = n3 * n3
    // gauche, droite, bas, haut ; marge un peu large car le tri ne tourne pas à chaque image
    const P = fr.planes.slice(0, 4).map((q) => [q.normal.x, q.normal.y, q.normal.z, q.constant + 2.3])
    const [[ax, ay, az, aw], [bx, by, bz, bw], [ex, ey, ez, ew], [gx, gy, gz, gw]] = P
    const px = cp.x, py = cp.y, pz = cp.z
    for (let i = 0; i < S.length; i++) {
      const X = cx[i], Y = cy[i], Z = cz[i], dx = X - px, dy = Y - py, dz = Z - pz, d2 = dx * dx + dy * dy + dz * dz
      if (d2 > m2 || ax * X + ay * Y + az * Z + aw < 0 || bx * X + by * Y + bz * Z + bw < 0 || ex * X + ey * Y + ez * Z + ew < 0 || gx * X + gy * Y + gz * Z + gw < 0) continue
      const s = S[i]
      let sc = 1
      if (s.hidden) { if (reveal <= 0.001) continue; sc = reveal }
      if (d2 > 1444) { // de loin, un rameau sur deux s'efface pendant que l'autre grandit
        const w = Math.min(1, (Math.sqrt(d2) - 38) / 16); if (i & 1) { if (w >= 0.98) continue; sc *= 1 - w } else sc *= 1 + 0.36 * w
      }
      put(d2 < n0 ? l0 : d2 < n1 ? l1 : d2 < n2 ? l2 : l3, s, sc)
    }
    flush(lods)
    stats.near = l0.n; stats.mid = l1.n; stats.far = l2.n + l3.n
    stats.tris = lods.reduce((a, l) => a + l.n * l.tris, 0)
  }

  // Feuillage allégé vu uniquement par la caméra des reflets
  const envLod = (() => {
    const g = sprigGeometry(3), cap = 1400
    const mk = () => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)
    const A = mk(), B = mk(), C = mk()
    g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iC', C); g.instanceCount = 0
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.layers.set(2); group.add(mesh)
    return { g, A, B, C, n: 0, mesh, cap }
  })()
  function updateEnv(c) {
    envLod.n = 0
    for (const s of S) {
      if (s.hidden || envLod.n >= envLod.cap) continue
      const d2 = (s.cx - c.x) ** 2 + (s.cy - c.y) ** 2 + (s.cz - c.z) ** 2
      if (d2 < 170 && d2 > 5) put(envLod, s, 1)
    }
    flush([envLod])
  }

  // bois + tronc
  const wg = new THREE.BufferGeometry()
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wood.pos, 3))
  wg.setAttribute('normal', new THREE.Float32BufferAttribute(wood.nor, 3))
  wg.setIndex(wood.idx)
  const wm = new THREE.Mesh(wg, barkMaterial(2.8, 2.8)); group.add(wm); wm.layers.enable(2)
  const trunk = new THREE.Mesh(trunkGeometry(), barkMaterial(2.6, 0.55)); group.add(trunk); trunk.layers.enable(2)

  return { group, update, updateEnv, stats, sprigs: S, tips }
}

function trunkGeometry() {
  const pos = [], idx = [], nor = []
  const rows = 70, cols = 40
  const roots = [0.4, 1.35, 2.5, 3.3, 4.4, 5.5]
  const rad = (th, y) => {
    let r = lerp(2.05, 0.12, Math.pow(clamp(y / H), 0.85))
    let f = 0
    for (const a of roots) { let d = Math.abs(((th - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); f += Math.exp(-d * d * 14) }
    r += Math.exp(-Math.max(0, y) * 0.75) * (0.5 + f * 3.4)
    r += 0.09 * Math.sin(th * 9 + Math.sin(y * 0.7) * 1.4) * Math.exp(-y * 0.02) * clamp(1 - y / H)
    return r
  }
  for (let i = 0; i <= rows; i++) {
    const y = -0.8 + (H + 0.8) * Math.pow(i / rows, 2.1)
    for (let j = 0; j <= cols; j++) {
      const th = (j / cols) * Math.PI * 2, r = rad(th, y)
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r)
      nor.push(Math.sin(th), 0.1, Math.cos(th))
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

function barkMaterial(sx, sy) {
  return material({
    uniforms: { uStretch: { value: new THREE.Vector3(sx, sy, sx) } },
    vertex: /* glsl */ `
      varying vec3 vP, vN; 
      void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragment: /* glsl */ `
      varying vec3 vP, vN; uniform vec3 uStretch;
      #include <kit>
      void main(){
        float an = atan(vP.x,vP.z);
        vec3 q = vP*uStretch;
        float n1 = vnoise(q*1.6), n2 = vnoise(q*4.5+7.);
        float crack = smoothstep(.32,.62,n1*.65+n2*.35);
        vec3 n = normalize(vN + (vec3(vnoise(q*3.+1.),.5,vnoise(q*3.+9.))-.5)*1.1);
        vec3 alb = mix(vec3(.02,.014,.011), vec3(.095,.062,.044), crack);
        float sn = smoothstep(.45,.8,n.y+n2*.25)*smoothstep(3.2,.2,vP.y);
        alb = mix(alb, vec3(.42,.17,.075), sn*.8); // poussière de terre rouge au pied
        float d = distance(cameraPosition,vP);
        vec3 c = alb*baseLight(vP,n,.25)*1.6*mix(.35,1.,crack);
        gl_FragColor = vec4(withFog(c,d),1.);
      }`,
  })
}
