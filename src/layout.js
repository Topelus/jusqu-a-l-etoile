import * as THREE from 'three'
import { rng } from './core.js'
import { at, uOfY, stations, nearestOnPath, distToSegment } from './path.js'

// Emplacement des grosses décorations du parcours. Le feuillage s'écarte autour d'elles.
const besidePath = (y, lat, up) => {
  const u = uOfY(y), c = at(u)
  const o = new THREE.Vector3(c.x, 0, c.z).normalize()
  return { a: c.clone(), b: c.clone().addScaledVector(o, lat).setY(c.y + up) }
}
const RED = 0xc4101c, GOLD = 0xf0a52a, DEEP = 0x7d0a18, PEARL = 0xf4e6d2
export const heroBalls = [
  [8.0, -3.5, 0.6, 1.25, GOLD, 6], [9.0, 3.3, 0.2, 1.05, RED, 0], [10.0, -3.6, 1.6, 0.8, DEEP, 2],
  [13.2, 3.4, 0.4, 1.3, RED, 7], [14.3, -3.5, 0.3, 1.2, GOLD, 1], [15.5, 3.2, 0.5, 1.05, PEARL, 5], [16.6, -3.3, 0.8, 1.15, RED, 3],
  [19.6, 3.2, 0.2, 0.9, 0x0f7a55, 0], [25.0, -3.2, 0.4, 1.0, 0x1c4fc4, 6], [27.4, 3.2, 0.2, 0.9, 0xb0186a, 2],
  [42.6, -2.7, 0.9, 0.75, 0xe9b04a, 1], [50.4, -2.9, 0.3, 0.7, GOLD, 2],
].map(([y, lat, up, r, color, kind]) => ({ ...besidePath(y, lat, up), r, color, kind }))

// Deux boules à portée de main de part et d'autre du message du niveau 2
{
  const s = stations[1]
  for (const [x, y, z, r, color, kind] of [[-2.75, 0.75, 0.2, 1.0, GOLD, 4], [2.7, -0.55, -0.1, 0.86, GOLD, 3], [2.5, 1.7, 1.4, 0.62, RED, 0], [-2.3, -1.45, 0.9, 0.6, RED, 2]]) {
    const b = s.msg.clone().addScaledVector(s.right, x).addScaledVector(s.dir, z); b.y += y
    heroBalls.push({ a: s.pos, b, r, color, kind })
  }
}

export const bells = [-2, -1, 0, 1, 2].map((i) => {
  const s = stations[3], p = s.msg.clone().addScaledVector(s.right, i * 0.56).addScaledVector(s.dir, -0.25)
  p.y += -1.42 - 0.07 * (4 - i * i) * 0.5
  return { p, i: i + 2 }
})

export const canes = [
  [29.6, -2.7, 0.5], [30.6, 2.7, 0.5, 'gong'], [31.4, -2.8, 0.9], [35.2, 2.6, 0.4], [36.3, -2.5, 0.2, 'masque'], [38.2, 2.6, 0.7, 'gong'], [39.2, -2.6, 0.5],
].map(([y, lat, up, kind]) => { const h = besidePath(y, lat, up); return { a: h.a, p: h.b, kind } })
{
  const s = stations[3]
  for (const x of [-2.55, 2.55]) { const p = s.msg.clone().addScaledVector(s.right, x); p.y += 0.35; canes.push({ a: s.pos, p, miroir: x < 0 }) }
}

export const flakes = [
  [41.4, -2.5, 0.8, 0.7], [42.8, -2.6, -0.4, 0.55], [45.0, -2.6, 1.2, 0.6], [48.8, -2.5, 0.9, 0.7], [51.6, -2.6, 0.4, 0.6],
].map(([y, lat, up, r]) => ({ ...besidePath(y, lat, up), r }))

// Cadeaux au pied : angle, rayon, largeur, hauteur, couleurs
const G = [
  [0.62, 5.0, 3.0, 2.5, 0xa8121e, 0xf2c66a, 5], [0.98, 4.6, 2.0, 1.5, 0x0f4a3a, 0xf4e2c0, 6], [0.22, 6.4, 2.3, 1.8, 0x14356e, 0xe8eefc, 3], [0.36, 4.7, 1.7, 3.2, 0xe9dcc4, 0xb3141f, 5],
  [0.4, 18.2, 2.6, 2.1, 0x7a0f1c, 0xffd98a, 6], [0.62, 16.6, 1.6, 1.4, 0xe4b04a, 0x7a0f1c, 0], [0.86, 14.4, 2.4, 2.9, 0x0f4a3a, 0xd9262e, 5], [1.12, 14.0, 1.8, 1.3, 0xefe4d0, 0x0f4a3a, 6],
  [1.35, 5.2, 2.2, 1.7, 0xc8923a, 0xfff0cc, 0], [1.7, 4.9, 1.6, 2.2, 0x9a1430, 0xf6d9a0, 5], [-0.62, 13.5, 2.2, 1.6, 0xb3141f, 0xf7ead2, 6], [-1.75, 9.5, 2.6, 2.2, 0x0f4a3a, 0xf0c25c, 1], [-0.28, 7.2, 1.4, 1.1, 0xf0c25c, 0xb3141f, 5],
  [2.3, 6.2, 2.5, 2.0, 0xb3141f, 0xf4e2c0, 6], [2.9, 7.2, 2.0, 1.5, 0x14356e, 0xf0c25c, 2], [3.4, 5.8, 1.8, 2.6, 0xe9dcc4, 0x0f4a3a, 5], [3.9, 8.0, 2.8, 1.8, 0x7a0f1c, 0xffd98a, 6], [4.6, 6.4, 2.1, 2.1, 0x0f4a3a, 0xf4e2c0, 0], [5.2, 9.0, 2.4, 1.7, 0xc8923a, 0x7a0f1c, 5],
]
export const gifts = G.map(([th, r, w, h, c1, c2, pat], i) => ({ x: Math.sin(th) * r, z: Math.cos(th) * r, w, h, c1, c2, pat, rot: rng(i + 5)() * 1.4 - 0.7 }))
  .filter((g) => { const p = new THREE.Vector3(g.x, 1.6, g.z); return nearestOnPath(p, 1.5).d > g.w * 0.62 + 1.1 && distToSegment(p, stations[0].pos, stations[0].msg) > g.w * 0.7 + 1.9 && p.distanceTo(stations[0].msg) > g.w * 0.7 + 1.9 })
// l'étiquette du premier message est nouée sur un très gros cadeau, deux autres l'encadrent
{
  const s = stations[0], face = Math.atan2(-s.dir.x, -s.dir.z)
  for (const [z, x, w, h, c1, c2, pat, r] of [[1.75, 0.1, 2.7, 2.75, 0xa8121e, 0xf2c66a, 1, 0.12], [0.9, 2.55, 1.5, 1.2, 0x0f4a3a, 0xf4e2c0, 5, -0.4], [0.7, -2.5, 1.35, 1.75, 0x8e1220, 0x14356e, 5, 0.45]]) {
    const p = s.msg.clone().addScaledVector(s.dir, z).addScaledVector(s.right, x)
    gifts.push({ x: p.x, z: p.z, w, h, c1, c2, pat, rot: face + r })
  }
}

// Places des personnages : à côté du message en paysage, dessous en portrait
const figures = stations.flatMap((s, i) => i === 0 ? [] : [2.8, -2.8, 0].map((x) => { const b = s.msg.clone().addScaledVector(s.right, x); b.y += x ? -0.5 : -2.6; return { a: s.pos, b, r: 0.6 } }))

export const keepouts = [
  ...figures,
  ...heroBalls.map((h) => ({ a: h.a, b: h.b, r: h.r })),
  ...canes.map((c) => ({ a: c.a, b: c.p, r: 0.6 })),
  ...flakes.map((f) => ({ a: f.a, b: f.b, r: f.r * 0.8 })),
]
