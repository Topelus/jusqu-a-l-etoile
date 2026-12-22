import * as THREE from 'three'
import { clamp, lerp, smooth } from './core.js'

export const H = 62
export const STAR = new THREE.Vector3(0, 64.4, 0)
export const treeR = (y) => 21 * Math.pow(1 - clamp((y - 3) / (H - 3)), 0.92) + 0.12

// Limites (en hauteur) des six niveaux
export const LEVEL_Y = [0, 7.2, 17.5, 28.5, 40, 53.5, 99]
export const levelOfY = (y) => { let i = 0; while (i < 5 && y >= LEVEL_Y[i + 1]) i++; return i }

const cyl = (th, r, y) => new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r)
const pts = [
  [0.0, 17.5, 1.5], [0.22, 14.2, 1.55], [0.5, 11.2, 1.75], [0.95, 9.0, 2.6], [1.5, 9.2, 4.6],
  [2.05, 11.4, 7.2], [2.55, 13.2, 9.6], [3.05, 13.6, 11.8], [3.6, 12.8, 14.2], [4.25, 11.6, 17.0],
  [4.95, 10.8, 20.0], [5.6, 10.3, 23.0], [6.3, 9.4, 26.2], [7.05, 8.6, 29.6], [7.85, 8.1, 33.0],
  [8.6, 7.5, 36.4], [9.4, 7.0, 40.2], [10.2, 6.7, 44.0], [10.95, 6.7, 47.6], [11.75, 6.6, 51.4],
  [12.5, 6.8, 55.4], [13.1, 7.8, 59.2], [13.6, 9.0, 62.4],
].map((a) => cyl(...a))

export const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
curve.arcLengthDivisions = 1200
export const PATH_LEN = curve.getLength()

const N = 700
export const samples = Array.from({ length: N + 1 }, (_, i) => curve.getPointAt(i / N))
export const at = (u, out = new THREE.Vector3()) => {
  const f = clamp(u) * N, i = Math.min(N - 1, Math.floor(f))
  return out.copy(samples[i]).lerp(samples[i + 1], f - i)
}
export const uOfY = (y) => { let i = samples.findIndex((p) => p.y >= y); return i / N }

// Haltes devant chaque message. side : angle depuis l'avant, + vers la droite.
const stationDefs = [
  { u: null, y: 1.72, side: -0.35, dist: 5.2, dy: -0.12 },
  { u: null, y: 11.6, side: -0.42, dist: 5.4, dy: 0.5 },
  { u: null, y: 22.6, side: -0.5, dist: 5.2, dy: 0.5 },
  { u: null, y: 33.6, side: -0.5, dist: 5.2, dy: 0.5 },
  { u: null, y: 46.8, side: -0.35, dist: 5.2, dy: 0.6 },
]
export const stations = stationDefs.map((d) => {
  const u = uOfY(d.y)
  const pos = at(u)
  const f = at(u + 0.012).sub(at(u - 0.012)); f.y = 0; f.normalize()
  const right = new THREE.Vector3(-f.z, 0, f.x)
  const dir = f.multiplyScalar(Math.cos(d.side)).addScaledVector(right, Math.sin(d.side))
  const msg = pos.clone().addScaledVector(dir, d.dist); msg.y += d.dy
  return { u, pos, dir: dir.clone(), right: new THREE.Vector3(-dir.z, 0, dir.x), msg }
})

const bump = (x, w) => { const t = clamp(1 - Math.abs(x) / w); return t * t * (3 - 2 * t) }
export const stationWeight = (i, u) => bump(u - stations[i].u, 0.05)

// Défilement -> avancée : on ralentit devant les messages.
export const CLIMB_END = 0.86
const M = 1600
const table = new Float32Array(M + 1)
{
  let acc = 0
  for (let i = 1; i <= M; i++) {
    const u = (i - 0.5) / M
    let slow = 0
    for (const s of stations) slow = Math.max(slow, bump(u - s.u, 0.034))
    slow = Math.max(slow, 0.75 * bump(u - 1, 0.05))
    acc += 1 / (1 - 0.86 * slow)
    table[i] = acc
  }
  for (let i = 0; i <= M; i++) table[i] /= acc
}
export function uOfP(p) {
  const q = clamp(p / CLIMB_END)
  let lo = 0, hi = M
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m] <= q) lo = m; else hi = m }
  return (lo + (q - table[lo]) / Math.max(1e-9, table[hi] - table[lo])) / M
}
export function pOfU(u) {
  const f = clamp(u) * M, i = Math.min(M - 1, Math.floor(f))
  return lerp(table[i], table[i + 1], f - i) * CLIMB_END
}
export const stationP = stations.map((s) => pOfU(s.u))
export const levelStartP = LEVEL_Y.slice(0, 6).map((y, i) => (i === 0 ? 0 : pOfU(uOfY(y))))

const firstAt = Array.from({ length: 64 }, (_, y) => { let i = 0; while (i < N && samples[i].y < y) i += 2; return Math.max(0, i - 2) })
// Point du chemin le plus proche ; sert à écarter le feuillage du passage.
const tmp = new THREE.Vector3()
export function nearestOnPath(p, maxDy = 4) {
  let best = 1e9, bi = -1
  // le chemin monte toujours : on ne parcourt que la tranche de hauteur utile
  for (let i = firstAt[Math.max(0, Math.min(63, Math.floor(p.y - maxDy)))]; i <= N; i += 2) {
    const s = samples[i]
    if (s.y > p.y + maxDy) break
    if (s.y < p.y - maxDy) continue
    const d = s.distanceToSquared(p)
    if (d < best) { best = d; bi = i }
  }
  return { d: Math.sqrt(best), i: bi, point: bi >= 0 ? samples[bi] : null }
}
export function pushFromPath(p, radius) {
  const n = nearestOnPath(p, radius + 0.5)
  if (!n.point || n.d >= radius) return false
  tmp.copy(p).sub(n.point)
  if (tmp.lengthSq() < 1e-4) tmp.set(0, -1, 0)
  // on dégage plutôt vers le haut ou le bas : une trouée naturelle entre deux étages
  tmp.y *= 1.6
  tmp.normalize()
  p.copy(n.point).addScaledVector(tmp, lerp(radius, radius * 1.12, n.d / radius))
  return true
}
export function distToSegment(p, a, b) {
  const ab = tmp.copy(b).sub(a)
  const t = clamp(((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / ab.lengthSq())
  return Math.hypot(p.x - a.x - ab.x * t, p.y - a.y - ab.y * t, p.z - a.z - ab.z * t)
}
export { smooth }
