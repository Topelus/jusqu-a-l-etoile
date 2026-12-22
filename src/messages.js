import * as THREE from 'three'
import { material } from './core.js'
import { stations } from './path.js'

export const TEXTS = [
  'Tout commence en bas, avec une jarre percée et une première main.',
  'Que ta maison soit pleine de rires et de gens que tu aimes.',
  'À ceux qui sont loin : ce soir, la même guirlande nous relie.',
  'Garde une place pour la musique, les gâteaux et les enfants.',
  'Que la paix se pose sur toi, sans bruit, comme la lune sur la lagune.',
]
export const FINAL_TEXT = 'Ce sapin, nous l’avons allumé ensemble. Comme le voulait le roi Ghézo, chacun a bouché un trou de la jarre.'

const SERIF = '"Grenze Gotisch"'
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
function fit(ctx, text, x, y, w, h, { weight = 600, max = 170, lh = 0.98, ink }) {
  let size = max, lines
  const wrap = () => {
    ctx.font = `${weight} ${size}px ${SERIF}`
    lines = ['']
    for (const word of text.split(' ')) {
      const t = lines.at(-1) ? lines.at(-1) + ' ' + word : word
      if (ctx.measureText(t).width > w && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = t
    }
    // pas de signe de ponctuation isolé en début de ligne
    for (let i = 1; i < lines.length; i++) if (/^[:;!?]/.test(lines[i])) { lines[i - 1] += ' ' + lines[i][0]; lines[i] = lines[i].slice(1).trim() }
    return lines.length * size * lh <= h && lines.every((l) => ctx.measureText(l).width <= w * 1.03)
  }
  while (!wrap() && size > 30) size -= 3
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const y0 = y - ((lines.length - 1) * size * lh) / 2
  lines.forEach((l, i) => ink(l, x, y0 + i * size * lh, size))
}
const tex = (c, r) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t }

const mat = (map, extra = {}) => material({
  side: THREE.DoubleSide, transparent: !!extra.alpha,
  uniforms: { map: { value: map }, uShow: { value: 0 }, uFloor: { value: extra.floor ?? 0.5 }, uSat: { value: extra.sheen ?? 0 } },
  vertex: `varying vec2 vUv; varying vec3 vP,vN; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragment: /* glsl */ `varying vec2 vUv; varying vec3 vP,vN; uniform sampler2D map; uniform float uShow,uFloor,uSat;
    #include <kit>
    void main(){ vec4 t=texture2D(map,vUv); if(t.a<.02) discard; vec3 a=pow(t.rgb,vec3(2.2)); vec3 v=normalize(cameraPosition-vP); vec3 n=normalize(vN); n*=sign(dot(n,v));
      vec3 l=min(baseLight(vP,n,.6),vec3(.55)); vec3 c=a*(l*.75+uFloor*uShow+.05);
      float s=pow(max(dot(n,normalize(normalize(uGuideP-vP)+v)),0.),24.); c+=uSat*s*uGuideC*.08*(1.-.6*uShow);
      gl_FragColor=vec4(mix(c,uFogC,fogAmount(distance(cameraPosition,vP))*(1.-uShow)), t.a); }`,
})
const planarUV = (g, w, h) => { const p = g.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = p.getX(i) / w + 0.5; u[i * 2 + 1] = p.getY(i) / h + 0.5 } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g }
const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s }
const grain = (x, w, h, a, n = 9000) => { for (let i = 0; i < n; i++) { x.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2) } }

// ---------- 1. étiquette de cadeau ----------
function tag(r, dedic) {
  const W = 1200, H = 900, [c, x] = canvas(W, H)
  x.fillStyle = '#ecd9b4'; x.fillRect(0, 0, W, H); grain(x, W, H, 0.025, 16000)
  x.strokeStyle = '#a5182a'; x.lineWidth = 7; x.beginPath(); const m = 42; x.moveTo(190, m); x.lineTo(W - 190, m); x.lineTo(W - m, 170); x.lineTo(W - m, H - m); x.lineTo(m, H - m); x.lineTo(m, 170); x.closePath(); x.stroke()
  x.strokeStyle = '#c98a2e'; x.lineWidth = 16; x.beginPath(); x.arc(W / 2, 116, 34, 0, 7); x.stroke(); x.fillStyle = '#1c120a'; x.beginPath(); x.arc(W / 2, 116, 24, 0, 7); x.fill()
  const ink = (l, X, Y) => { x.fillStyle = '#35060e'; x.fillText(l, X, Y) }
  if (dedic) { x.textAlign = 'center'; x.fillStyle = '#a5182a'; x.font = `600 74px ${SERIF}`; x.textBaseline = 'middle'; x.fillText(dedic, W / 2, H - 120, W - 200) }
  fit(x, TEXTS[0], W / 2, dedic ? 445 : 505, W - 190, dedic ? 500 : 640, { max: 178, ink })
  const w = 3.2, h = 2.4, s = new THREE.Shape(), k = w / W
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - 150 * k); s.lineTo(w / 2 - 170 * k, h / 2); s.lineTo(-w / 2 + 170 * k, h / 2); s.lineTo(-w / 2, h / 2 - 150 * k)
  return { mesh: new THREE.Mesh(planarUV(new THREE.ShapeGeometry(s), w, h), mat(tex(c, r), { floor: 0.3 })), w, top: h / 2 - 0.31 }
}
// ---------- 2. grosse boule ----------
function ball(r) {
  const W = 1200, H = 1200, [c, x] = canvas(W, H)
  const g = x.createRadialGradient(430, 380, 40, 600, 620, 860); g.addColorStop(0, '#d32232'); g.addColorStop(0.45, '#9c0f1f'); g.addColorStop(1, '#4a0510')
  x.fillStyle = g; x.fillRect(0, 0, W, H); grain(x, W, H, 0.02)
  for (const [y, s] of [[175, 1], [1025, -1]]) {
    x.strokeStyle = '#f2c469'; x.lineWidth = 9; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke()
    for (let i = 0; i < 26; i++) { x.fillStyle = '#f2c469'; x.beginPath(); x.arc(i * 48 + 24, y - s * 34, 11, 0, 7); x.fill() }
  }
  fit(x, TEXTS[1], 600, 600, 800, 700, { max: 168, ink: (l, X, Y) => { x.fillStyle = 'rgba(30,0,6,.55)'; x.fillText(l, X + 4, Y + 6); x.fillStyle = '#ffe9b8'; x.fillText(l, X, Y) } })
  const R = 1.55, a = 1.22
  const G = new THREE.Group()
  const front = new THREE.SphereGeometry(R * 1.002, 48, 36, Math.PI / 2 - a, a * 2, Math.PI / 2 - a, a * 2)
  const m = mat(tex(c, r), { floor: 0.5, sheen: 1 })
  G.add(new THREE.Mesh(front, m))
  const [c2, x2] = canvas(8, 8); x2.fillStyle = '#5e0713'; x2.fillRect(0, 0, 8, 8)
  G.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.996, 40, 28), mat(tex(c2, r), { floor: 0.35, sheen: 1 })))
  return { mesh: G, w: R * 2, top: R, cap: true }
}
// ---------- 3. ruban de satin ----------
function ribbon(r) {
  const W = 1500, H = 780, [c, x] = canvas(W, H)
  const g = x.createLinearGradient(0, 0, W, 0); ['#8f1024', '#c31a34', '#a01228', '#cb2039', '#96112a', '#c01a33', '#8a0f22'].forEach((k, i) => g.addColorStop(i / 6, k))
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  for (let i = 0; i < H; i += 3) { x.fillStyle = `rgba(255,255,255,${0.012 + 0.012 * Math.sin(i)})`; x.fillRect(0, i, W, 1) }
  x.fillStyle = '#eec36c'; x.fillRect(0, 34, W, 9); x.fillRect(0, H - 43, W, 9)
  fit(x, TEXTS[2], W / 2, H / 2 + 4, 1180, 610, { max: 178, ink: (l, X, Y) => { x.fillStyle = 'rgba(40,0,8,.5)'; x.fillText(l, X + 4, Y + 5); x.fillStyle = '#fff2d6'; x.fillText(l, X, Y) } })
  const w = 3.7, h = 1.92, geo = new THREE.PlaneGeometry(w, h, 60, 8), p = geo.attributes.position
  for (let i = 0; i < p.count; i++) { const X = p.getX(i); p.setZ(i, 0.09 * Math.sin(X * 2.4)); p.setY(i, p.getY(i) + 0.05 * Math.sin(X * 1.7 + 0.6)) }
  geo.computeVertexNormals()
  const m = mat(tex(c, r), { floor: 0.5, sheen: 0.8 })
  const G = new THREE.Group(); G.add(new THREE.Mesh(geo, m))
  // pans repliés en queue d'aronde
  const [c2, x2] = canvas(8, 8); x2.fillStyle = '#7a0c1d'; x2.fillRect(0, 0, 8, 8); const m2 = mat(tex(c2, r), { floor: 0.35, sheen: 0.6 })
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(0, -h / 2); sh.lineTo(s * 0.85, -h / 2); sh.lineTo(s * 0.5, 0); sh.lineTo(s * 0.85, h / 2); sh.lineTo(0, h / 2)
    const q = new THREE.Mesh(new THREE.ShapeGeometry(sh), m2); q.position.set(s * (w / 2 - 0.3), -0.26, -0.22); q.rotation.y = s * 0.35; G.add(q)
  }
  return { mesh: G, w: w + 0.45, top: h / 2, two: true }
}
// ---------- 4. pain d'épices ----------
function ginger(r) {
  const W = 1300, H = 1000, [c, x] = canvas(W, H)
  const g = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 800); g.addColorStop(0, '#a85a22'); g.addColorStop(0.7, '#8b4417'); g.addColorStop(1, '#58260c')
  x.fillStyle = g; x.fillRect(0, 0, W, H); grain(x, W, H, 0.05, 20000)
  x.lineCap = 'round'; x.lineJoin = 'round'
  // glaçage : vague régulière sur le pourtour
  const pts = []; const mx = 74, my = 74
  for (let i = 0; i <= 26; i++) pts.push([mx + ((W - 2 * mx) * i) / 26, my, 0, 1]); for (let i = 1; i <= 19; i++) pts.push([W - mx, my + ((H - 2 * my) * i) / 19, -1, 0])
  for (let i = 1; i <= 26; i++) pts.push([W - mx - ((W - 2 * mx) * i) / 26, H - my, 0, -1]); for (let i = 1; i <= 19; i++) pts.push([mx, H - my - ((H - 2 * my) * i) / 19, 1, 0])
  const wave = (col, dy, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); pts.forEach(([X, Y, nx, ny], i) => { const k = (i % 2) * 22; i ? x.lineTo(X + nx * k, Y + ny * k + dy) : x.moveTo(X, Y + dy) }); x.closePath(); x.stroke() }
  wave('rgba(50,18,4,.6)', 7, 17); wave('#fff6ea', 0, 15)
  for (const [X, Y, k] of [[150, 150, '#e0263c'], [W - 150, 150, '#2f9d5c'], [150, H - 150, '#2f9d5c'], [W - 150, H - 150, '#e0263c']]) { x.fillStyle = 'rgba(40,14,2,.5)'; x.beginPath(); x.arc(X + 4, Y + 7, 30, 0, 7); x.fill(); x.fillStyle = k; x.beginPath(); x.arc(X, Y, 29, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(X - 9, Y - 10, 8, 0, 7); x.fill() }
  fit(x, TEXTS[3], W / 2, H / 2, 960, 660, { max: 176, weight: 700, ink: (l, X, Y) => { x.fillStyle = 'rgba(44,14,2,.75)'; x.fillText(l, X + 4, Y + 8); x.strokeStyle = '#fffaf0'; x.lineWidth = 3; x.strokeText(l, X, Y); x.fillStyle = '#fffaf0'; x.fillText(l, X, Y) } })
  const w = 3.1, h = 2.38
  const m = mat(tex(c, r), { floor: 0.55 })
  const e = new THREE.ExtrudeGeometry(rr(w - 0.1, h - 0.1, 0.36), { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 10 }); e.translate(0, 0, -0.2)
  return { mesh: new THREE.Mesh(planarUV(e, w, h), m), w, top: h / 2 }
}
// ---------- 5. calebasse pyrogravée, ronde comme la lune ----------
function lune(r) {
  const W = 1200, [c, x] = canvas(W, W), M = W / 2
  const g = x.createRadialGradient(M - 90, M - 120, 80, M, M, M); g.addColorStop(0, '#f8e3b4'); g.addColorStop(0.65, '#e3b66e'); g.addColorStop(1, '#a8692c')
  x.fillStyle = g; x.fillRect(0, 0, W, W); grain(x, W, W, 0.03, 16000)
  x.strokeStyle = x.fillStyle = '#4a1f0a'; x.lineJoin = 'round'
  for (const [R, l] of [[584, 8], [488, 6]]) { x.lineWidth = l; x.beginPath(); x.arc(M, M, R, 0, 7); x.stroke() }
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832, b = 6.2832 / 40, P = (R, q) => [M + Math.cos(q) * R, M + Math.sin(q) * R]; x.beginPath(); x.moveTo(...P(574, a)); x.lineTo(...P(574, a + b)); x.lineTo(...P(524, a + b / 2)); x.fill(); x.beginPath(); x.arc(...P(507, a), 6, 0, 7); x.fill() }
  fit(x, TEXTS[4], M, M, 800, 700, { max: 168, ink: (l, X, Y) => { x.fillStyle = 'rgba(255,240,205,.7)'; x.fillText(l, X + 2, Y + 4); x.fillStyle = '#35120a'; x.fillText(l, X, Y) } })
  const R = 1.52, prof = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * 1.0; prof.push(new THREE.Vector2(Math.max(0.001, (Math.sin(a) / Math.sin(1)) * R), (Math.cos(a) - Math.cos(1)) * 0.75)) }
  const e = new THREE.LatheGeometry(prof, 56); e.rotateX(Math.PI / 2); e.translate(0, 0, -0.1)
  return { mesh: new THREE.Mesh(planarUV(e, R * 2, R * 2), mat(tex(c, r), { floor: 0.34, sheen: 0.5 })), w: R * 2, top: R }
}

export function buildMessages(renderer, dedication) {
  const group = new THREE.Group()
  const make = [(r) => tag(r, dedication), ball, ribbon, ginger, lune]
  const items = stations.map((s, i) => {
    const o = make[i](renderer), pivot = new THREE.Group(), g = new THREE.Group()
    pivot.position.copy(s.msg); pivot.rotation.y = Math.atan2(-s.dir.x, -s.dir.z)
    pivot.add(g); g.add(o.mesh)
    // ficelle dorée vers la branche au-dessus
    const [c, x] = canvas(4, 4); x.fillStyle = '#d8a548'; x.fillRect(0, 0, 4, 4); const sm = mat(tex(c, renderer), { floor: 0.35 })
    for (const X of o.two ? [-1.5, 1.5] : [0]) {
      const L = i === 0 ? 1.1 : 3.6, q = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L, 5), sm); q.position.set(X, o.top + L / 2, 0); if (i === 0) q.rotation.x = -0.5, q.position.z = -0.27; g.add(q)
    }
    if (o.cap) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.26, 20), sm); q.position.y = o.top + 0.08; g.add(q) }
    group.add(pivot)
    const mats = new Set(); g.traverse((m) => m.material && mats.add(m.material))
    return { pivot, g, w: o.w, top: o.top, swing: 0, vel: 0, show: (v) => mats.forEach((m) => { m.uniforms.uShow.value = v }) }
  })
  group.traverse((m) => m.layers.enable(2))
  return { group, items,
    fit(camera) { // tient toujours dans la largeur de l'écran
      const vis = 2 * Math.tan((camera.fov * Math.PI) / 360) * 5.1 * camera.aspect
      items.forEach((it) => { const k = Math.min(1.12, (vis * (camera.aspect < 0.8 ? 0.8 : 0.88)) / it.w); it.pivot.scale.setScalar(k) })
    } }
}
