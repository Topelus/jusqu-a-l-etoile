import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from './core.js'
import { cap, ell, champ, peau } from './statue.js'

// Les monuments du lointain. Chacun regarde vers +z, le pied à y = 0. Au-delà de 1,2, une couleur éclaire d'elle-même.
export const tag = (g, c) => {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set(c, i * 3)
  g.setAttribute('col', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
export const B = (w, h, d, x, y, z, c) => tag(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c)
const S = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => tag(new THREE.SphereGeometry(r, 9, 7).scale(sx, sy, sz).translate(x, y, z), c)
const Q = (r, x, y, z, c, fin = 0) => tag(new THREE.IcosahedronGeometry(r, fin).translate(x, y, z), c) // petites boules, vues de loin
const T = (a, b, r0, r1, c, seg = 7) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return tag(new THREE.CylinderGeometry(r1, r0, l, seg).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z), c) }
const CREME = [0.62, 0.52, 0.38], PIERRE = [0.3, 0.27, 0.25], ROUGE = [0.55, 0.03, 0.022], BRUN = [0.28, 0.075, 0.035], OR = [0.72, 0.42, 0.1], BRONZE = [0.055, 0.05, 0.042], LUEUR = [2.6, 1.5, 0.6]

// Place de l'Étoile Rouge, à Cotonou : une colonne évasée sur une étoile, une figure au bras levé
export function etoileRouge() {
  const P = [], star = (R, r, h, y, c) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832 + Math.PI / 2, q = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q) } P.push(tag(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), c)) }
  star(15, 7.2, 1.6, -0.4, PIERRE); star(13.6, 6.2, 2.9, 0, ROUGE); star(9, 4, 3.6, 0, ROUGE)
  P.push(tag(new THREE.LatheGeometry([[3.3, 3], [2.3, 5], [1.7, 8], [1.4, 13], [1.25, 20], [1.15, 29], [1.35, 29.2], [1.35, 29.8], [0.01, 29.8]].map((a) => new THREE.Vector2(...a)), 10), CREME))
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832 + Math.PI / 2; P.push(T([Math.cos(a) * 1.62, 8, Math.sin(a) * 1.62], [Math.cos(a) * 1.13, 28.6, Math.sin(a) * 1.13], 0.26, 0.16, [0.5, 0.42, 0.31], 4)) }
  // la figure : une houe brandie, un fagot sur l'autre bras
  P.push(T([-0.35, 29.8, 0], [-0.25, 32, 0], 0.3, 0.36, BRONZE), T([0.4, 29.8, 0.25], [0.25, 32, 0.05], 0.3, 0.36, BRONZE), T([0, 31.8, 0], [0, 34, 0.05], 0.55, 0.68, BRONZE, 9), S(0.42, 0, 34.95, 0.08, BRONZE, 0.9, 1.15, 1),
    T([-0.6, 33.9, 0], [-1.0, 35.5, 0.1], 0.24, 0.2, BRONZE), T([-1.0, 35.5, 0.1], [-0.85, 37.1, 0.15], 0.2, 0.15, BRONZE), T([-0.9, 36.6, 0.15], [-0.75, 38.8, 0.15], 0.08, 0.08, BRONZE), T([-0.85, 38.7, 0.15], [0.15, 38.5, 0.2], 0.2, 0.08, BRONZE),
    T([0.6, 33.8, 0], [1.0, 32.6, 0.3], 0.24, 0.2, BRONZE), T([1.1, 31.6, 0.3], [1.0, 35, 0.2], 0.3, 0.24, BRONZE))
  return mergeGeometries(P)
}

// Porte du Non-Retour, à Ouidah : l'arche, sa frise de captifs, les figures de bronze de part et d'autre
export function porteNonRetour() {
  const P = [], fig = (x, y, z, s, c) => { P.push(B(0.34 * s, 1.15 * s, 0.22, x, y, z, c), Q(0.23 * s, x, y + 0.75 * s, z, c), B(0.62 * s, 0.13 * s, 0.24, x, y + 0.25 * s, z, c)) }
  P.push(B(34, 0.5, 13, 0, 0, 0, PIERRE), B(28, 0.6, 9.5, 0, 0.5, 0, CREME))
  const a = new THREE.Shape(); a.moveTo(-4.5, 0); a.lineTo(-4.5, 11); a.lineTo(4.5, 11); a.lineTo(4.5, 0); a.lineTo(3.9, 0); a.lineTo(3.9, 6.2); a.absellipse(0, 6.2, 3.9, 3.7, 0, Math.PI, false); a.lineTo(-3.9, 0)
  P.push(tag(new THREE.ExtrudeGeometry(a, { depth: 3, bevelEnabled: false, curveSegments: 16 }).translate(0, 0.8, -1.5), CREME))
  for (const s of [-1, 1]) {
    for (const x of [4.6, 7.6]) P.push(B(0.95, 11, 3.8, s * x, 6.2, 0, CREME))
    P.push(B(2.3, 11, 2.8, s * 6.1, 6.2, 0, BRUN)); for (const z of [1.5, -1.5]) for (let i = 0; i < 6; i++) fig(s * 6.1, 1.9 + i * 1.7, z, 0.95, OR)
    // trois silhouettes liées
    for (const k of [-1, 0, 1]) { const x = s * 12.6 + k * 1.25; P.push(T([x, 0.8, 0], [x, 6.6, 0], 0.62, 0.42, BRONZE), S(0.5, x, 7.3, 0, BRONZE, 0.8, 1.2, 0.8), T([x, 7.8, 0], [x, 8.4, 0], 0.18, 0.05, BRONZE)) }
    P.push(tag(new THREE.TorusGeometry(2.2, 0.2, 6, 22).scale(1, 0.75, 1).translate(s * 12.6, 4.6, 0.6), BRONZE), T([s * 12.6 - 2, 6, 0.3], [s * 12.6 + 2, 6, 0.3], 0.13, 0.13, BRONZE), S(0.3, s * 3, 1.1, 2.6, LUEUR), S(0.3, s * 9, 1.1, 2.6, LUEUR))
  }
  P.push(B(17.2, 4, 5, 0, 13.6, 0, CREME), B(18, 0.5, 5.8, 0, 15.8, 0, CREME), B(16.2, 3, 5.2, 0, 13.6, 0, BRUN))
  for (const z of [2.68, -2.68]) for (let i = 0; i < 13; i++) for (const s of [-1, 1]) fig(s * (0.75 + i * 0.57), 13.5 - (i % 2) * 0.3, z, 1.15, OR)
  return mergeGeometries(P)
}

// Palais royaux d'Abomey : longs murs de terre rouge, bas-reliefs en carrés, toit bas
export function palaisAbomey() {
  const r = rng(77), P = [], MUR = [0.4, 0.13, 0.055], FONDS = [[0.6, 0.5, 0.34], [0.05, 0.1, 0.24], [0.62, 0.36, 0.06], [0.04, 0.035, 0.04]], ENCRE = [[0.5, 0.03, 0.03], [0.62, 0.52, 0.36], [0.05, 0.1, 0.26], [0.06, 0.26, 0.12]]
  const corps = (L, x0, z0) => {
    P.push(B(L, 5, 6.5, x0, 2.1, z0, MUR), B(L + 0.3, 0.8, 6.8, x0, 0.2, z0, [0.14, 0.05, 0.03]))
    const s = new THREE.Shape(); s.moveTo(-5.6, 0); s.lineTo(0, 3.6); s.lineTo(5.6, 0); s.lineTo(5.5, -0.3); s.lineTo(0, 3.1); s.lineTo(-5.5, -0.3)
    P.push(tag(new THREE.ExtrudeGeometry(s, { depth: L + 2.4, bevelEnabled: false }).translate(0, 0, -(L + 2.4) / 2).rotateY(Math.PI / 2).translate(x0, 4.4, z0), [0.27, 0.17, 0.08]))
    for (const k of [-1, 1]) { const t = new THREE.Shape(); t.moveTo(-3.25, 0); t.lineTo(0, 2.1); t.lineTo(3.25, 0); P.push(tag(new THREE.ShapeGeometry(t).rotateY(Math.PI / 2).translate(x0 + k * L / 2, 4.6, z0), MUR)) }
    const n = Math.floor(L / 2.3)
    for (let i = 0; i < n; i++) {
      const x = x0 - L / 2 + (i + 0.5) * (L / n), z = z0 + 3.27
      if (i % 4 === 2) { P.push(B(1.3, 3, 0.08, x, 1.3, z, LUEUR)); continue }
      const f = FONDS[Math.floor(r() * 4)], e = ENCRE[Math.floor(r() * 4)], m = Math.floor(r() * 4), q = z + 0.12
      P.push(B(1.65, 1.65, 0.14, x, 2.6, z, [0.5, 0.42, 0.3]), B(1.45, 1.45, 0.18, x, 2.6, z, f))
      if (m === 0) P.push(B(0.8, 0.32, 0.1, x, 2.65, q, e), B(0.13, 0.4, 0.1, x - 0.28, 2.35, q, e), B(0.13, 0.4, 0.1, x + 0.28, 2.35, q, e), S(0.2, x + 0.46, 2.92, q, e, 1, 1, 0.4)) // lion
      else if (m === 1) P.push(S(0.52, x, 2.6, q, e, 1, 0.42, 0.2), B(0.13, 0.55, 0.1, x - 0.52, 2.6, q, e), B(0.24, 0.24, 0.1, x + 0.05, 2.88, q, e)) // requin
      else if (m === 2) P.push(S(0.32, x, 2.45, q, e, 0.9, 1.15, 0.3), B(0.5, 0.12, 0.1, x, 2.95, q, e), B(0.12, 0.42, 0.1, x, 3.0, q, e)) // ananas
      else P.push(B(0.15, 1.05, 0.1, x - 0.12, 2.6, q, e), B(0.62, 0.24, 0.1, x + 0.2, 3.0, q, e)) // récade
    }
    for (let i = 0; i <= n; i += 2) P.push(B(0.42, 4.3, 0.42, x0 - L / 2 + (i * L) / n, 2.1, z0 + 5, [0.52, 0.42, 0.3]))
  }
  corps(28, 0, 0); corps(13, -22, 5); corps(13, 22, 5)
  for (const s of [-1, 1]) P.push(B(14, 2.6, 0.9, s * 13, 0.9, 12, MUR), B(14.3, 0.3, 1.2, s * 13, 2.3, 12, [0.5, 0.4, 0.28]), B(1.8, 4, 1.8, s * 5.2, 1.6, 12, MUR), S(0.42, s * 5.2, 4, 12, LUEUR))
  return mergeGeometries(P)
}

// Bio Guéra : le cavalier sur son cheval cabré, lance à la main. Le cheval regarde vers +x.
export function bioGuera(h = 0.16) {
  const V = [
    ell([-0.95, 3.1, 0], [1, 1, 0.74]), cap([-0.7, 3.4, 0], [0.9, 4.9, 0], 0.84, 0.78), ell([1.1, 5.1, 0], [0.82, 0.92, 0.66]),
    cap([1.25, 5.5, 0], [1.95, 7.05, 0], 0.62, 0.36), cap([1.95, 7.2, 0], [2.85, 6.65, 0], 0.35, 0.19), ell([2.2, 6.95, 0], [0.42, 0.36, 0.26]),
    cap([1.85, 7.4, 0.15], [1.78, 7.85, 0.17], 0.11, 0.04), cap([1.85, 7.4, -0.15], [1.78, 7.85, -0.17], 0.11, 0.04),
    cap([0.85, 6.0, 0], [1.3, 7.0, 0], 0.17, 0.2), cap([1.3, 7.0, 0], [1.75, 7.5, 0], 0.2, 0.12),
    cap([1.25, 4.7, 0.36], [2.45, 4.75, 0.42], 0.36, 0.23), cap([2.45, 4.75, 0.42], [2.45, 3.6, 0.42], 0.2, 0.12), ell([2.42, 3.4, 0.42], [0.2, 0.17, 0.17]),
    cap([1.4, 5.0, -0.36], [2.6, 5.45, -0.42], 0.36, 0.23), cap([2.6, 5.45, -0.42], [3.0, 4.4, -0.42], 0.2, 0.12), ell([3.02, 4.2, -0.42], [0.2, 0.17, 0.17]),
    ...[0.42, -0.42].flatMap((z, i) => [cap([-0.95, 2.95, z], [-0.35 + i * 0.3, 1.95, z], 0.66, 0.36), cap([-0.35 + i * 0.3, 1.95, z], [-1.0 + i * 0.35, 1.05, z], 0.29, 0.18), cap([-1.0 + i * 0.35, 1.05, z], [-0.7 + i * 0.35, 0.2, z], 0.17, 0.15), ell([-0.62 + i * 0.35, 0.12, z], [0.27, 0.17, 0.2])]),
    cap([-1.75, 3.45, 0], [-2.4, 2.7, 0], 0.2, 0.3), cap([-2.4, 2.7, 0], [-2.55, 1.2, 0], 0.3, 0.1),
    // le cavalier et son manteau
    cap([0.0, 5.3, 0], [0.32, 6.6, 0], 0.5, 0.46), cap([0.28, 6.62, 0.42], [0.28, 6.62, -0.42], 0.26, 0.26), cap([0.4, 6.9, 0], [0.55, 7.3, 0], 0.2, 0.2), ell([0.62, 7.45, 0], [0.32, 0.37, 0.29]), ell([0.55, 7.72, 0], [0.42, 0.25, 0.4]),
    ...[0.62, -0.62].flatMap((z) => [cap([0.0, 5.05, z * 0.8], [0.8, 4.45, z * 1.3], 0.36, 0.27), cap([0.8, 4.45, z * 1.3], [0.5, 3.35, z * 1.35], 0.23, 0.15), ell([0.65, 3.2, z * 1.35], [0.3, 0.14, 0.15])]),
    cap([0.28, 6.55, -0.55], [0.1, 5.85, -0.98], 0.22, 0.18), cap([0.1, 5.85, -0.98], [0.75, 5.72, -1.08], 0.17, 0.14), cap([0.3, 6.55, 0.55], [0.85, 6.0, 0.7], 0.22, 0.17), cap([0.85, 6.0, 0.7], [1.4, 6.1, 0.35], 0.16, 0.13),
    ell([-0.35, 5.9, 0], [0.5, 0.95, 0.62]), cap([-0.55, 5.6, 0.1], [-1.75, 4.9, 0.15], 0.42, 0.26), cap([-1.75, 4.9, 0.15], [-2.7, 4.95, 0.2], 0.26, 0.09), ell([-1.45, 1.5, 0], [0.4, 1.35, 0.3]),
  ]
  const f = champ(V, 0.2), OMBRE = [0.17, 0.09, 0.03], CLAIR = [0.4, 0.23, 0.075]
  const g = peau((x, y, z) => { const d = f(x, y, z); return d < 0.25 && x < 0 && y > 4.4 ? d + 0.04 * Math.sin(y * 9 + x * 4) : d }, [-3.1, -0.15, -1.45], [6.6, 8.3, 2.9], h, (x, y) => (y > 7.6 && x < 1.2 ? CLAIR : x < -1.2 && y < 3.4 ? OMBRE : [0.31, 0.175, 0.058]))
  const parts = [g, T([-2.4, 6.7, -1.12], [3.7, 4.85, -1.12], 0.085, 0.085, CLAIR), T([3.55, 4.9, -1.12], [4.6, 4.58, -1.12], 0.24, 0.01, CLAIR, 4), B(4.6, 1.5, 3, -0.5, -0.75, 0, [0.4, 0.37, 0.34]), B(5.6, 0.5, 4, -0.5, -1.65, 0, PIERRE)]
  return mergeGeometries(parts)
}

// Les villageois venus au pied du sapin, une lampe à la main. Le blanc pur prend la couleur du pagne.
const PEAU = [0.1, 0.045, 0.022], PAGNE = [1, 1, 1], LAMPE = [6, 3.3, 1.1]
export const femme = () => mergeGeometries([tag(new THREE.CylinderGeometry(0.22, 0.42, 1.15, 9).translate(0, 0.58, 0), PAGNE), tag(new THREE.CylinderGeometry(0.2, 0.25, 0.55, 8).translate(0, 1.38, 0), [0.6, 0.5, 0.36]), Q(0.18, 0, 1.86, 0, PEAU, 1), S(0.21, 0, 2.0, -0.05, PAGNE, 1, 0.7, 1),
  T([-0.24, 1.55, 0], [-0.3, 1.15, 0.28], 0.07, 0.055, PEAU, 4), T([0.24, 1.55, 0], [0.26, 1.35, 0.4], 0.07, 0.055, PEAU, 4), Q(0.11, 0.24, 1.5, 0.46, LAMPE)])
export const homme = () => mergeGeometries([tag(new THREE.CylinderGeometry(0.27, 0.4, 1.0, 8).translate(0, 1.16, 0), PAGNE), T([-0.13, 0, 0], [-0.13, 0.75, 0], 0.09, 0.11, [0.12, 0.1, 0.1], 4), T([0.13, 0, 0], [0.13, 0.75, 0], 0.09, 0.11, [0.12, 0.1, 0.1], 4), Q(0.18, 0, 1.92, 0, PEAU, 1), tag(new THREE.CylinderGeometry(0.17, 0.18, 0.18, 8).translate(0, 2.06, 0), PAGNE),
  T([-0.28, 1.58, 0], [-0.42, 2.05, 0.2], 0.08, 0.055, PEAU, 4), T([-0.42, 2.05, 0.2], [-0.4, 2.35, 0.25], 0.055, 0.05, PEAU, 4), Q(0.11, -0.4, 2.5, 0.25, LAMPE), T([0.28, 1.58, 0], [0.32, 1.05, 0.12], 0.08, 0.055, PEAU, 4)])
