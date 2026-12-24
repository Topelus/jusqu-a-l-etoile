import * as THREE from 'three'
import { U, clamp, smooth, material } from './core.js'
import { STAR } from './path.js'

// ---------- Le vœu écrit en étoiles ----------
// Placé en coordonnées d'écran (donc toujours lisible), mais au fond du ciel : le sapin passe devant.
const MAX = 5200
// additif la nuit (alpha nul), couvrant le jour
const JOUR_NUIT = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
export function buildWish() {
  const g = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3), rnd = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)
  g.setAttribute('position', pos); g.setAttribute('rnd', rnd); g.setDrawRange(0, 0)
  const uni = { uT: { value: 0 }, uFrom: { value: new THREE.Vector2() }, uPx: { value: 3 }, uAsp: { value: 1 }, uStill: { value: 0 } }
  const pts = new THREE.Points(g, material({
    transparent: true, depthWrite: false, ...JOUR_NUIT, uniforms: uni,
    vertex: /* glsl */ `attribute vec3 rnd; uniform float uT,uPx,uAsp,uStill; uniform vec2 uFrom; uniform float uTime; varying float vA;
      void main(){
        float k=clamp((uT-rnd.x)/1.25,0.,1.); float e=1.-pow(1.-k,3.); if(uStill>.5) e=1.;
        vec2 a=uFrom,b=position.xy; vec2 d=b-a; vec2 n=vec2(-d.y,d.x);
        vec2 p=mix(a,b,e)+n*sin(e*3.1416)*(.18+.16*rnd.y);
        float tw=.72+.28*sin(uTime*(1.2+rnd.z*2.2)+rnd.y*40.);
        vA=smoothstep(0.,.12,k)*mix(1.,tw,e)*(1.+2.2*exp(-pow((k-1.)*7.,2.))*step(k,.999));
        gl_Position=vec4(p,.99995,1.); gl_PointSize=uPx*(.75+.75*rnd.z)*(1.+1.4*(1.-e)); }`,
    fragment: `varying float vA; uniform float uJour; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float s=1.-r; gl_FragColor=vec4(vec3(1.,.86,.6)*vA*(s*1.4+s*s*s*2.2)*mix(1.,.045,smoothstep(.35,.75,uJour)),0.); }`,
  })); pts.frustumCulled = false; pts.renderOrder = 12; pts.visible = false
  // lueur continue derrière les étoiles, pour que le texte reste net même sur petit écran
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace
  const qg = new THREE.PlaneGeometry(1, 1)
  const glow = new THREE.Mesh(qg, material({
    transparent: true, depthWrite: false, ...JOUR_NUIT, uniforms: { map: { value: tex }, uBox: { value: new THREE.Vector4() }, uA: { value: 0 } },
    vertex: `varying vec2 vUv; uniform vec4 uBox; void main(){ vUv=uv; gl_Position=vec4(uBox.xy+position.xy*uBox.zw,.99996,1.); }`,
    fragment: `varying vec2 vUv; uniform sampler2D map; uniform float uA,uJour; void main(){ float wipe=smoothstep(0.,.12,uA*1.12-vUv.x), m=texture2D(map,vUv).r*wipe, j=smoothstep(.35,.75,uJour); m=mix(m,smoothstep(.12,.42,m),j); gl_FragColor=vec4(mix(vec3(1.,.74,.42)*.62,vec3(.1,.02,.07),j)*m,m*j*.97); }`, // le matin, l'encre devient sombre sous la poussière d'étoiles
  })); glow.frustumCulled = false; glow.renderOrder = 11; glow.visible = false
  const group = new THREE.Group(); group.add(glow, pts)
  const S = { name: '', wish: '', t0: null, last: '' }
  const v = new THREE.Vector3()

  function layout(w, h, starY) {
    const asp = w / h, wide = asp > 1.15
    const low = wide ? 0 : Math.round(clamp(starY + (h > 1000 && asp > 0.7 ? 0.13 : 0.11), 0.1, 0.55) * 40) / 40 // en portrait, le texte s'arrête au-dessus de l'étoile
    const key = [S.name, S.wish, w, h].join('|'); if (key === S.last) return
    S.last = key
    const box = wide ? { x: -0.375, y: 0.63, w: 0.97, h: 0.54 } : { x: 0, y: (low + 0.72) / 2, w: 1.8, h: 0.72 - low }
    const pw = (box.w / 2) * w, ph = (box.h / 2) * h, W = 1024, H = Math.max(64, Math.round((W * ph) / pw))
    cv.width = W; cv.height = H
    const x = cv.getContext('2d', { willReadFrequently: true })
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = wide ? 'left' : 'center'
    const X = wide ? 4 : W / 2
    const wrap = (text, font, size, max) => { x.font = `${font.replace('%', size)}`; const L = ['']; for (const m of text.split(/\s+/)) { const t = L.at(-1) ? L.at(-1) + ' ' + m : m; if (x.measureText(t).width > max && L.at(-1)) L.push(m); else L[L.length - 1] = t } return L }
    const NF = '700 %px "Grenze Gotisch"', WF = '600 %px Grenze'
    let k = 1, nl, wl, ns, ws, tot
    do { // le prénom en grand, le vœu dessous
      ns = Math.min(H * 0.5, 210) * k; ws = Math.min(H * 0.3, 108) * k
      nl = S.name ? wrap(S.name, NF, ns, W - 28) : []; wl = S.wish ? wrap(S.wish, WF, ws, W - 28) : []
      tot = nl.length * ns * 0.95 + wl.length * ws * 1.04
      const over = [...nl.map((l) => [l, NF, ns]), ...wl.map((l) => [l, WF, ws])].some(([l, f, s]) => { x.font = f.replace('%', s); return x.measureText(l).width > W - 24 })
      if (wl.length > 1) for (let m = W - 60; m > W * 0.4; m -= 24) { const z = wrap(S.wish, WF, ws, m); if (z.length > wl.length) break; wl = z } // lignes équilibrées
      if (tot <= H && nl.length <= 1 && !over) break
      k *= 0.94
    } while (k > 0.2)
    let y = (H - tot) / 2
    x.font = NF.replace('%', ns); for (const l of nl) { x.fillText(l, X, y + ns * 0.48); y += ns * 0.95 }
    x.font = WF.replace('%', ws); for (const l of wl) { x.fillText(l, X, y + ws * 0.52); y += ws * 1.04 }
    const d = x.getImageData(0, 0, W, H).data
    // semis régulier légèrement bousculé dans l'encre
    let ink = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 128) ink++
    const gap = Math.max(3, Math.sqrt(ink / (MAX * 0.92)))
    let n = 0
    for (let yy = 0; yy < H; yy += gap) for (let xx = 0; xx < W && n < MAX; xx += gap) {
      const jx = xx + (Math.random() - 0.5) * gap * 0.3, jy = yy + (Math.random() - 0.5) * gap * 0.3
      if (d[(Math.min(H - 1, Math.max(0, Math.round(jy))) * W + Math.min(W - 1, Math.max(0, Math.round(jx)))) * 4] < 128) continue
      pos.setXYZ(n, box.x + (jx / W - 0.5) * box.w, box.y - (jy / H - 0.5) * box.h, 0)
      rnd.setXYZ(n, (jx / W) * 2.3 + (jy / H) * 0.5 + Math.random() * 0.25, Math.random(), Math.random()); n++
    }
    g.setDrawRange(0, n); pos.needsUpdate = rnd.needsUpdate = true
    uni.uPx.value = Math.max(1.6, (gap / W) * pw * 1.35)
        tex.dispose(); tex.needsUpdate = true
    glow.material.uniforms.uBox.value.set(box.x, box.y, box.w, box.h)
  }
  return {
    group, S,
    get has() { return !!(S.name || S.wish) },
    set(name, wish) { S.name = name; S.wish = wish; S.t0 = null; pts.visible = glow.visible = false },
    layout,
    update(t, r, camera, w, h, still) {
      if (!this.has || r < (S.t0 === null ? 0.97 : 0.5)) { S.t0 = null; pts.visible = glow.visible = false; return false }
      let began = false
      if (S.t0 === null) { S.t0 = t; began = true }
      v.copy(STAR).project(camera)
      if (began || still || r > 0.97) layout(w, h, v.y)
      const e = t - S.t0
      uni.uFrom.value.set(v.x, v.y)
      uni.uT.value = still ? 99 : e; uni.uStill.value = still ? 1 : 0
      glow.material.uniforms.uA.value = still ? 1 : smooth(1.6, 4.4, e)
      pts.visible = glow.visible = true
      return began
    },
  }
}

// ---------- Le traîneau, en silhouette ----------
const FR = 4, FW = 1024, FH = 256
function drawTeam(x, f) {
  x.save(); x.translate(0, f * FH); x.beginPath(); x.rect(0, 0, FW, FH); x.clip()
  x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'
  const line = (w, ...p) => { x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke() }
  const blob = (X, Y, a, b, r = 0) => { x.beginPath(); x.ellipse(X, Y, a, b, r, 0, 7); x.fill() }
  // traîneau : caisse, patin
  x.beginPath(); x.moveTo(78, 118); x.quadraticCurveTo(70, 176, 104, 190); x.lineTo(232, 190); x.quadraticCurveTo(270, 184, 276, 132); x.quadraticCurveTo(282, 112, 300, 118); x.quadraticCurveTo(262, 98, 256, 146); x.quadraticCurveTo(196, 160, 168, 138); x.quadraticCurveTo(120, 140, 100, 106); x.quadraticCurveTo(88, 90, 78, 118); x.fill()
  x.lineWidth = 7; x.beginPath(); x.moveTo(70, 214); x.lineTo(262, 214); x.quadraticCurveTo(306, 212, 308, 178); x.quadraticCurveTo(306, 164, 294, 170); x.stroke()
  line(6, 118, 190, 114, 212); line(6, 218, 190, 224, 212)
  // hotte de cadeaux
  x.beginPath(); x.moveTo(96, 138); x.quadraticCurveTo(66, 78, 112, 58); x.quadraticCurveTo(118, 42, 130, 54); x.quadraticCurveTo(172, 66, 162, 140); x.fill()
  x.fillRect(120, 34, 26, 26); x.fillRect(92, 52, 20, 20)
  // père Noël : corps, tête, barbe, bonnet, bras levé
  blob(200, 122, 33, 37); blob(209, 74, 19, 20); blob(217, 90, 15, 17)
  x.beginPath(); x.moveTo(190, 66); x.quadraticCurveTo(200, 32, 178, 30); x.quadraticCurveTo(216, 14, 229, 62); x.fill(); blob(175, 35, 8, 8); line(9, 189, 66, 229, 64)
  const wave = Math.sin((f / FR) * 6.283) * 9
  line(14, 214, 108, 246, 92 , 258, 62 + wave); blob(259, 56 + wave, 9, 9); line(13, 206, 120, 244, 132)
  // rênes et rennes
  for (let i = 0; i < 4; i++) {
    const X = 410 + i * 158, ph = (f / FR + i * 0.27) * 6.283, Y = 128 + Math.sin(ph) * 7, s = 1
    line(3, i ? X - 158 + 30 : 250, i ? 118 : 130, X + 28, Y - 14)
    blob(X, Y, 41, 17, -0.06)
    x.beginPath(); x.moveTo(X + 24, Y - 12); x.quadraticCurveTo(X + 48, Y - 22, X + 52, Y - 48); x.lineTo(X + 68, Y - 42); x.quadraticCurveTo(X + 62, Y - 6, X + 34, Y + 10); x.fill()
    blob(X + 70, Y - 44, 18, 9, 0.35); blob(X + 54, Y - 56, 8, 4, -0.7); blob(X - 41, Y - 9, 9, 5, -0.7)
    for (const o of [0, 7]) { line(4, X + 58 - o, Y - 52, X + 50 - o, Y - 72, X + 58 - o, Y - 92); line(3.5, X + 50 - o, Y - 72, X + 36 - o, Y - 86); line(3.5, X + 54 - o, Y - 82, X + 68 - o, Y - 94) }
    const leg = (bx, a, b) => line(6.5, bx, Y + 8, bx + Math.sin(a) * 26, Y + 12 + Math.cos(a) * 22, bx + Math.sin(a) * 26 + Math.sin(b) * 24, Y + 12 + Math.cos(a) * 22 + Math.cos(b) * 22)
    const c = Math.sin(ph), c2 = Math.sin(ph + 0.9)
    leg(X + 28, 0.75 + 0.55 * c, 0.1 - 0.9 * c2); leg(X + 20, 0.55 + 0.6 * c2, 0.2 - 0.8 * c); leg(X - 28, -0.6 + 0.6 * c, -1.0 + 0.5 * c2); leg(X - 22, -0.35 + 0.6 * c2, -0.9 + 0.5 * c)
  }
  x.restore()
}
export function buildSanta(parts) {
  const c = document.createElement('canvas'); c.width = FW; c.height = FH * FR
  const x = c.getContext('2d'); for (let f = 0; f < FR; f++) drawTeam(x, f)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4
  const uni = { map: { value: tex }, uF: { value: 0 }, uLen: { value: 30 }, uDir: { value: 1 }, uTilt: { value: 0 }, uFade: { value: 0 }, uC: { value: new THREE.Vector3() } }
  const mk = (glow) => material({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uni, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertex: /* glsl */ `varying vec2 vU; uniform vec3 uC; uniform float uLen,uDir,uTilt; void main(){ vU=uv; vec4 mv=viewMatrix*vec4(uC,1.); vec2 p=position.xy*vec2(uLen,uLen*.25)*${glow ? 'vec2(1.5,3.4)' : '1.'}; p.x*=uDir; float c=cos(uTilt),s=sin(uTilt); mv.xy+=mat2(c,s,-s,c)*p; gl_Position=projectionMatrix*mv; }`,
    fragment: glow
      ? `varying vec2 vU; uniform float uFade; void main(){ vec2 q=(vU-.5)*2.; float r=length(q); gl_FragColor=vec4(vec3(1.,.62,.28)*exp(-r*r*3.6)*(1.-smoothstep(.75,1.,r))*.1*uFade,1.); }`
      : /* glsl */ `varying vec2 vU; uniform sampler2D map; uniform float uF,uFade;
        float A(vec2 u){ u=clamp(u,.002,.998); return texture2D(map,vec2(u.x,1.-(uF+1.-u.y)/4.)).a; }
        void main(){ float a=A(vU); if(a<.02) discard; float rim=clamp(a-A(vU+vec2(-.0035,.02)),0.,1.);
          float nose=smoothstep(.013,.0,length((vU-vec2(.9785,.665))*vec2(1.,.25)));
          gl_FragColor=vec4(vec3(.004,.006,.018)+vec3(1.5,.92,.42)*rim+vec3(6.,.3,.15)*nose,a*uFade); }`,
  })
  const quad = new THREE.PlaneGeometry(1, 1)
  const halo = new THREE.Mesh(quad, mk(true)), body = new THREE.Mesh(quad, mk(false))
  halo.renderOrder = 13; body.renderOrder = 14
  const group = new THREE.Group(); group.add(halo, body); group.visible = false
  for (const m of [halo, body]) m.frustumCulled = false
  const F = { on: false, t: 0, next: 0, dist: 170, passes: 0 }, p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), v = new THREE.Vector3()
  const place = (az, el, out) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  return {
    group, F, pos: uni.uC.value, get len() { return uni.uLen.value },
    // az : azimut central ; el : hauteur ; sweep : demi-balayage
    fly({ az, el, sweep, dur, len, dir = 1, arch = 0.06 }) { Object.assign(F, { on: true, t: 0, az, el, sweep, dur, dir, arch }); uni.uLen.value = len; F.passes++ },
    update(dt, t, camera) {
      if (!F.on) { group.visible = false; return }
      F.t += dt; const k = F.t / F.dur; if (k >= 1) { F.on = false; F.next = t + 9; group.visible = false; return }
      const where = (k, o) => place(F.az - F.dir * F.sweep * (k * 2 - 1), F.el + F.arch * Math.sin(k * 3.1416) + 0.012 * Math.sin(k * F.dur * 1.1), o).multiplyScalar(F.dist).add(camera.position)
      where(k, p); where(k + 0.01, q)
      uni.uC.value.copy(p)
      d.copy(q).applyMatrix4(camera.matrixWorldInverse).sub(v.copy(p).applyMatrix4(camera.matrixWorldInverse))
      uni.uDir.value = d.x >= 0 ? 1 : -1; uni.uTilt.value = Math.atan2(d.y, Math.abs(d.x)) * uni.uDir.value
      uni.uF.value = Math.floor(t * 9) % FR; uni.uFade.value = clamp(Math.min(F.t / 1.2, (F.dur - F.t) / 1.2))
      group.visible = true
      // sillage de poussière dorée
      if (Math.random() < dt * 34) { v.copy(q).sub(p).normalize(); const L = uni.uLen.value; const s = p.clone().addScaledVector(v, -L * 0.42); s.y += (Math.random() - 0.6) * L * 0.08; parts.emit(s, v.multiplyScalar(-1.5).add(d.set(Math.random() - .5, Math.random() - .7, Math.random() - .5)), { s: L * (0.008 + Math.random() * 0.012), life: 2.6, g: -0.5, drag: 0.4, c: [1.7, 1.05, 0.45] }) }
    },
  }
}
