import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// La statue de l'Amazone de Cotonou, sculptée en volume : une somme adoucie de formes simples,
// puis une peau tirée par « surface nets ». 10 unités de haut, tournée vers +z.
export const cap = (a, b, ra, rb) => ({ t: 0, a, b, ra, rb })
export const ell = (c, r) => ({ t: 1, c, r })
const BODY = [
  // tête, tournée vers sa gauche
  ell([.48, 9.28, .08], [.4, .55, .47]), ell([.54, 9.02, .3], [.26, .32, .24]), cap([.4, 9.62, -.12], [.5, 9.5, .1], .36, .36), cap([.62, 9.2, .5], [.62, 9.1, .56], .06, .07),
  cap([.36, 8.85, 0], [.24, 8.3, -.05], .23, .3),
  // buste
  cap([-.62, 8.12, -.05], [.85, 7.98, -.05], .36, .34), ell([.15, 7.6, .02], [.86, .85, .55]), ell([-.16, 7.5, .42], [.36, .36, .32]), ell([.5, 7.45, .42], [.36, .36, .32]), ell([.1, 6.65, 0], [.62, .75, .46]),
  // hanches et pagne noué
  ell([.02, 5.7, 0], [.92, .8, .68]), cap([-.6, 6.35, .22], [.75, 6.3, .25], .2, .2), ell([.3, 6.28, .5], [.24, .2, .18]), cap([.3, 6.1, .52], [.12, 5.2, .72], .15, .1), cap([-.95, 5.7, .1], [-1.25, 4.35, .12], .3, .2),
  // bras droit et bracelets
  ell([-.78, 8.1, -.02], [.42, .4, .4]), cap([-.86, 7.95, 0], [-1.34, 6.95, .0], .3, .23), cap([-1.34, 6.95, 0], [-1.27, 5.72, .42], .24, .17), cap([-1.32, 6.4, .2], [-1.28, 5.85, .38], .23, .21), ell([-1.2, 5.45, .56], [.2, .25, .2]),
  // bras gauche
  ell([1.0, 7.92, -.02], [.38, .38, .38]), cap([1.05, 7.8, -.05], [1.34, 6.7, -.22], .27, .22), cap([1.34, 6.7, -.22], [1.42, 5.5, .25], .22, .16), ell([1.42, 5.32, .32], [.2, .23, .2]),
  // jambe droite, tendue
  cap([-.42, 5.4, 0], [-.86, 3.75, .08], .76, .72), cap([-.8, 3.9, .08], [-.98, 3.2, .1], .5, .36), cap([-1.0, 3.0, .1], [-1.32, .75, -.02], .34, .2), ell([-1.12, 2.1, -.06], [.3, .6, .32]), cap([-1.33, .4, -.05], [-1.42, .26, .62], .2, .15),
  // jambe gauche, pied sur le rocher
  cap([.45, 5.4, .1], [1.1, 4.25, .68], .76, .72), cap([1.05, 4.3, .66], [1.3, 3.75, .85], .5, .4), cap([1.3, 3.65, .85], [.8, 1.55, .5], .34, .2), ell([1.05, 2.8, .58], [.3, .55, .32]), cap([.8, 1.3, .48], [1.05, 1.12, 1.1], .2, .15),
]
const ROCK = [ell([.55, .5, .35], [1.25, .7, 1.1]), ell([.2, 1.6, -.55], [.85, 1.9, .6]), ell([-.35, .7, -.7], [1.2, 1.1, .7]), ell([1.3, .35, .5], [.9, .5, .9]), ell([-1.5, .0, .1], [1, .25, 1])]
// le sabre court et le fusil, trop fins pour la peau : des pièces à part
const tige = (a, b, r0, r1, sx = 1, seg = 8) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, seg).scale(sx, 1, 1).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z) }
const armes = () => [
  [new THREE.BoxGeometry(2.5, .42, .1).translate(1.25, 0, 0).rotateZ(-.3).rotateY(-.24).translate(-1.12, 5.5, .72), LAME], [tige([-1.42, 5.62, .5], [-1.0, 5.46, .74], .12, .12), SOMBRE], [new THREE.BoxGeometry(.1, .62, .3).rotateZ(-.3).translate(-1.05, 5.47, .72), CUIVRE],
  [tige([1.08, 3.7, .5], [1.3, 4.7, .4], .3, .17, .6), CUIVRE], [tige([1.28, 4.6, .4], [1.62, 6.2, .24], .17, .13), CUIVRE], [tige([1.5, 5.6, .3], [2.3, 9.2, -.05], .11, .09), SOMBRE],
]
const PEAU = [.062, .035, .022], TISSU = [.2, .105, .035], CUIVRE = [.34, .19, .06], LAME = [.42, .33, .22], SOMBRE = [.04, .028, .022], ROCHE = [.085, .06, .048], CHEVEUX = [.03, .02, .016]
const teinte = (x, y, z) => {
  if (y < 3.6 && ROCK.some((s) => dist(s, x, y, z) < .12)) return ROCHE
  if (y > 9.5 || (y > 9.1 && z < -.12)) return CHEVEUX
  if (y > 5.95 && y < 6.5 && x > -1 && x < 1.08) return CUIVRE // ceinture
  if (y > 3.32 && y < 6.1 && x > -1.62 - (y - 4) * .3 && !(x > 1.2 && y > 4.9) && !(x < -1.08 && y > 4.9)) return TISSU
  if (y > 6.95 && y < 8.02 && x > -.8 && x < .98) return TISSU // bustier
  if ((y > 5.8 && y < 6.3 && (x < -1 || x > 1.15)) || (y > 7.35 && y < 7.6 && (x < -.8 || x > 1))) return CUIVRE // bracelets
  return PEAU
}
function dist(s, x, y, z) {
  if (s.t === 1) { const [a, b, c] = s.c, [u, v, w] = s.r, dx = (x - a) / u, dy = (y - b) / v, dz = (z - c) / w, k = Math.sqrt(dx * dx + dy * dy + dz * dz), k2 = Math.sqrt((dx / u) ** 2 + (dy / v) ** 2 + (dz / w) ** 2); return k2 > 1e-6 ? (k * (k - 1)) / k2 : -Math.min(u, v, w) }
  const [ax, ay, az] = s.a, ex = s.b[0] - ax, ey = s.b[1] - ay, ez = s.b[2] - az, px = x - ax, py = y - ay, pz = z - az
  const l = ex * ex + ey * ey + ez * ez, h = Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / l)), qx = px - ex * h, qy = py - ey * h, qz = pz - ez * h
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (s.ra + (s.rb - s.ra) * h)
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
export const champ = (V, k) => (x, y, z) => { let d = 9; for (const s of V) d = smin(d, dist(s, x, y, z), k); return d }
function field(x, y, z) {
  let d = 9, r = 9
  for (const s of BODY) d = smin(d, dist(s, x, y, z), .2)
  for (const s of ROCK) r = smin(r, dist(s, x, y, z), .25)
  if (r < .6) r += .09 * Math.sin(x * 4.1 + y * 2) * Math.sin(y * 3.3 + z * 2.7) + .05 * Math.sin(x * 9 + z * 7)
  // plis du pagne et des jambières
  if (d < .25 && y > 3.1 && y < 6.1) d += .045 * Math.sin(Math.atan2(x, z + .4) * 15 + y * 1.4)
  return Math.min(d, r)
}

// Tire une peau autour du volume « field », dans la boîte d'origine o et de taille t, au pas h
export function peau(field, o, t, h, teinte) {
  const [nx, ny, nz] = t.map((l) => Math.ceil(l / h))
  const V = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k)
  // grille grossière d'abord : on n'évalue finement que près de la surface
  const B = 4
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = field(o[0] + (i + B / 2) * h, o[1] + (j + B / 2) * h, o[2] + (k + B / 2) * h), far = Math.abs(c) > B * h * 1.02
    for (let kk = k; kk < Math.min(nz, k + B); kk++) for (let jj = j; jj < Math.min(ny, j + B); jj++) for (let ii = i; ii < Math.min(nx, i + B); ii++) V[id(ii, jj, kk)] = far ? c : field(o[0] + ii * h, o[1] + jj * h, o[2] + kk * h)
  }
  const ix = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = []
  const E = []; for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) if (!(a & (1 << b))) E.push([a, a | (1 << b)])
  const C = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { C[c] = V[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (C[c] < 0) m |= 1 << c }
    if (m === 0 || m === 255) continue
    let x = 0, y = 0, z = 0, q = 0
    for (const [a, b] of E) if ((C[a] < 0) !== (C[b] < 0)) { const t = C[a] / (C[a] - C[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; q++ }
    ix[id(i, j, k)] = pos.length / 3; pos.push(o[0] + (i + x / q) * h, o[1] + (j + y / q) * h, o[2] + (k + z / q) * h)
  }
  const st = [1, nx, nx * ny]
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = id(i, j, k), s = V[p] < 0
    for (let a = 0; a < 3; a++) {
      if (s === (V[p + st[a]] < 0)) continue
      const u = st[(a + 1) % 3], v = st[(a + 2) % 3], A = ix[p], Bq = ix[p - u], Cq = ix[p - u - v], Dq = ix[p - v]
      if (A < 0 || Bq < 0 || Cq < 0 || Dq < 0) continue
      s ? idx.push(A, Bq, Cq, A, Cq, Dq) : idx.push(A, Cq, Bq, A, Dq, Cq)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  const q = g.toNonIndexed(), P = q.attributes.position, K = new Float32Array(P.count * 3)
  for (let i = 0; i < P.count; i++) K.set(teinte(P.getX(i), P.getY(i), P.getZ(i)), i * 3)
  q.setAttribute('col', new THREE.BufferAttribute(K, 3)); q.deleteAttribute('uv')
  return q
}

export function statueGeometry(h = 0.15) {
  const parts = [peau(field, [-2.75, -.2, -1.7], [5.2, 10.35, 3.5], h, teinte), ...armes().map(([m, c]) => { const q = m.toNonIndexed(), k = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < k.length; i += 3) k.set(c, i); q.setAttribute('col', new THREE.BufferAttribute(k, 3)); return q })]
  for (const q of parts) q.deleteAttribute('uv')
  return mergeGeometries(parts)
}
