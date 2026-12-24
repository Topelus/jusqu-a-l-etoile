import * as THREE from 'three'
import { clamp } from './core.js'
import { STAR, stations, nearestOnPath } from './path.js'
import { ART } from './art.js'
import { RECADES } from './benin.js'
import { BIO } from './matin.js'

// Toutes les interactions sont facultatives : la montée ne dépend jamais d'elles.
export function buildPlay(ctx) {
  const { canvas, camera, cam, S, bulbs, tree, orn, parts, messages, guidePos, audio, ui, ignite, wake, reduced, santa, dolls, give, monuments, matin, cadeaux } = ctx
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), prevDir = new THREE.Vector3(), sph = new THREE.Sphere(), hit = new THREE.Vector3()
  const tmp3 = new THREE.Vector3()
  const buissons = tree.sprigs.filter((s) => s.cy > 37 && s.cy < 57 && !s.hidden && nearestOnPath(tmp.set(s.cx, s.cy, s.cz), 8).d < 8)
  const moving = new Set()
  // « Vive le vent » : la clochette suivante palpite
  const tune = [2, 2, 2, 2, 2, 2, 2, 4, 0, 1, 2, 3, 3, 3, 3, 3, 2, 2, 2, 2, 1, 1, 2, 1, 4]
  let step = 0, lastBell = -9
  let drag = null, hoverId = null

  const setRay = (x, y) => { ndc.set((x / innerWidth) * 2 - 1, -(y / canvas.clientHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray }
  const ballHit = (r) => { let best = null, bd = 30; for (const b of orn.balls) { sph.center.copy(b.now); sph.radius = b.r * 1.08; if (r.intersectSphere(sph, hit)) { const d = hit.distanceTo(r.origin); if (d < bd) { bd = d; best = b } } } return best }
  const near = (r, p, rad) => { const d = tmp2.copy(p).sub(r.origin).dot(r.direction); return d > 0.4 && r.distanceToPoint(p) < rad ? d : 0 }

  function pushBall(b, dir, k) {
    b.vz += dir.x * k; b.vx += -dir.z * k
    audio.ball(b.r, Math.min(1, k)); if (b.hero && k > 0.8) parts.burst(b.now, 14, 1.8, { life: 1, s: 0.035 })
  }
  function ring(b, i, strong) {
    b.v += strong ? 7 : 4.5; b.lit = 1; audio.bell(i)
    parts.burst(tmp.copy(b.p).setY(b.p.y - 0.2), 7, 1.1, { life: 0.9, s: 0.03 })
    if (S.t - lastBell > 9) step = 0
    lastBell = S.t
    if (tune[step] === i) { step++; if (step === tune.length) { step = 0; ui.toast('Vive le vent ! Tu l’as joué en entier.'); parts.burst(b.p, 90, 3, { life: 2 }); audio.levelUp(3) } }
    ui.done(3)
  }
  function reveille(r, strength) { // les branches frissonnent et des lucioles s'envolent
    let n = 0
    for (const s of buissons) {
      if (s.pris && S.t - s.pris < 5) continue
      tmp.set(s.cx, s.cy, s.cz)
      const d = tmp2.copy(tmp).sub(r.origin).dot(r.direction)
      if (d < 0.8 || d > 15 || r.distanceToPoint(tmp) > 0.75 + d * 0.055) continue
      s.pris = S.t; s.kv = -1.1 * strength; moving.add(s)
      if (n++ < 7) for (let i = 0; i < 3; i++) {
        tmp2.copy(tmp); tmp2.x += (Math.random() - 0.5) * 1.6; tmp2.y += 0.2; tmp2.z += (Math.random() - 0.5) * 1.6
        const v = tmp3.randomDirection().multiplyScalar(0.5 + Math.random() * 0.6); v.y = Math.abs(v.y) + 0.2
        parts.emit(tmp2, v, { s: 0.035 + Math.random() * 0.035, c: [1.5, 2.1, 0.45], life: 3.6, g: 0.12, drag: 0.7 })
      }
    }
    if (n) { audio.lucioles(Math.min(1, n / 5)); ui.done(4) }
  }

  const POSTES = { 'L’Amazone de Cotonou': 'amazone', 'La place de l’Étoile Rouge, à Cotonou': 'etoile', 'Les palais royaux d’Abomey': 'palais', 'Ganvié, la cité sur l’eau': 'ganvie' }
  function sweep(x, y, dx, dy, tap) {
    const r = setRay(x, y), sp = Math.hypot(dx, dy)
    let id = null
    if (matin.E.poste !== null) { // devant les cadeaux ou à un poste d'observation
      if (matin.E.poste === 'cadeaux') for (const it of cadeaux.items) if (near(r, it.centre, it.w * 0.62)) { id = 'cadeau' + it.i; if (tap) matin.ouvrir(it.i); break }
      hoverId = id; canvas.style.cursor = id ? 'pointer' : drag ? 'grabbing' : 'grab'; prevDir.copy(r.direction); return
    }
    if (S.p > 0.985 && matin.libre) for (const it of cadeaux.items) if (near(r, it.centre, 2.7)) { id = 'cadeaux'; if (tap) matin.aller('cadeaux'); break }
    // niveau 6
    if (S.attente !== null && (near(r, STAR, 2.4) || near(r, guidePos, 0.9))) { id = 'star'; if (tap) ignite() }
    if (!S.awake && near(r, guidePos, 0.6)) { id = 'guide'; if (tap) wake(true) }
    // le traîneau : un clic, et il lâche une pluie d'étincelles
    if (!id && santa.group.visible && near(r, santa.pos, santa.len * 0.34)) { id = 'santa'; if (tap) { audio.sleigh(3); parts.burst(santa.pos, 70, santa.len * 0.32, { s: santa.len * 0.016, life: 2.4, g: -3 }); ui.toast('Ho ho ho ! Joyeux Noël !') } }
    // les personnages : un clic, ils sautillent et tendent la main
    if (!id && S.awake) for (const it of dolls.items) if (it.center.distanceTo(r.origin) < 11 && near(r, it.center, 0.62)) { id = 'doll' + it.i; if (tap) { it.hop = 1; it.lit = 0.5; audio.cane(it.i + 2); if (!give(it.i)) ui.toast(dolls.phrase(it.i)) } break }
    // clochettes, récades, gankogui, masque
    if (!id) for (const b of orn.bellItems) if (b.g.position.distanceTo(r.origin) < 14 && near(r, tmp.copy(b.p), 0.29)) { id = 'bell' + b.i; if (tap || hoverId !== id) ring(b, b.i, tap); break }
    if (!id) for (const c of orn.caneItems) if (c.p.distanceTo(r.origin) < 14 && near(r, tmp.copy(c.p), 0.75)) { id = 'cane' + c.i; if (tap || hoverId !== id) { c.v += 3.5; c.lit = 0.35; if (c.kind === 'gong') audio.gong(); else audio.cane(c.i); if (tap) ui.toast(c.kind === 'recade' ? RECADES[c.modele] : c.kind === 'gong' ? 'Le gankogui, la double cloche qui mène la danse' : 'Masque Guèlèdè, qui rend hommage aux mères'); ui.done(3) } break }
    if (!id) for (const f of orn.flakeItems) if (f.p.distanceTo(r.origin) < 14 && near(r, f.p, f.r)) { id = 'fl' + f.p.x; if (tap || hoverId !== id) { f.spin = Math.min(3, f.spin + 1.6); audio.flake(f.r) } break }
    // message : il se balance
    if (!id) for (const m of messages.items) if (m.pivot.position.distanceTo(r.origin) < 9 && near(r, m.pivot.position, 1.25)) { if (tap) { m.vel += 1.1; audio.ball(1.4, 0.4); id = 'msg' } break }
    // boules
    if (!id) {
      const b = ballHit(r)
      if (b) { id = 'ball' + orn.balls.indexOf(b); if (tap) { pushBall(b, r.direction, 1.5); if (b.kind > 3) ui.toast(ART[b.kind - 4]) } else if (hoverId !== id && sp > 1) pushBall(b, tmp.copy(r.direction).sub(prevDir).multiplyScalar(6).clampLength(0, 1), 0.7); if (S.level === 1) ui.done(1) }
    }
    // à la fin, on touche un monument et il dit son nom
    if (!id && S.p > 0.985) {
      const c = r.origin, w = r.direction, k = -(c.x * w.x + c.z * w.z) / (w.x * w.x + w.z * w.z) // passage au plus près du tronc
      const cache = Math.hypot(c.x + w.x * k, c.z + w.z * k) < 19 * (1 - clamp((c.y + w.y * k) / 62))
      if (!cache) for (const m of monuments) if (m.p.x * c.x + m.p.z * c.z < 0 && near(r, m.p, m.r)) { id = 'lieu' + m.nom; if (tap) { audio.cane(monuments.indexOf(m) + 1); ui.done('fin'); if (POSTES[m.nom]) matin.aller(POSTES[m.nom]); else ui.toast(BIO) } break }
    }
    // ampoules entremêlées
    if (S.level === 2 || S.level === 1) {
      let k = 0
      for (let i = 0; i < bulbs.count; i++) {
        if (!bulbs.inter[i] || bulbs.touch[i] > 0) continue
        tmp.fromArray(bulbs.pos, i * 3)
        const d = near(r, tmp, 0.42 + 0.03 * tmp.distanceTo(r.origin)); if (!d || d > 13) continue
        bulbs.touch[i] = 0.02; if (k++ < 2) audio.bulb(i)
      }
      if (k) ui.done(2)
    }
    if (S.level === 4 && (sp > 2 || tap)) reveille(r, tap ? 1.5 : 1)
    hoverId = id
    canvas.style.cursor = id ? 'pointer' : S.p > 0.985 ? (drag ? 'grabbing' : 'grab') : ''
    prevDir.copy(r.direction)
  }

  let lx = 0, ly = 0, downAt = null
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') cam.ptr.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1))
    if (drag && matin.E.poste !== null) { const h = innerHeight, f = (camera.fov * Math.PI) / 180, dx = (e.clientX - drag.x) / h * f, dy = (e.clientY - drag.y) / h * f; if (Math.abs(dx) + Math.abs(dy) > 0.001) { matin.tourner(dx, dy); matin.E.yv = clamp(dx / Math.max(0.008, (e.timeStamp - drag.t) / 1000), -2, 2) } drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp } else if (drag) { const d = (e.clientX - drag.x) / innerWidth; S.orbitV = -d * 3.2 / Math.max(0.008, (e.timeStamp - drag.t) / 1000); S.orbit -= d * 3.2; if (Math.abs(S.orbit) > 0.5) ui.done('fin'); drag.x = e.clientX; drag.t = e.timeStamp }
    if (e.target === canvas && !(e.pointerType === 'touch')) sweep(e.clientX, e.clientY, e.clientX - lx, e.clientY - ly, false)
    lx = e.clientX; ly = e.clientY
  }, { passive: true })
  canvas.addEventListener('pointerdown', (e) => {
    audio.gesture(); downAt = { x: e.clientX, y: e.clientY }; lx = e.clientX; ly = e.clientY
    if (S.p > 0.985) { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; S.orbitV = 0; canvas.setPointerCapture?.(e.pointerId) }
  })
  canvas.addEventListener('pointerup', (e) => { drag = null; if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 12) sweep(e.clientX, e.clientY, 0, 0, true); downAt = null })
  addEventListener('pointercancel', () => { drag = null; downAt = null })
  // au doigt, glisser fait monter ET agit sur ce qu'on effleure
  canvas.addEventListener('touchmove', (e) => { const q = e.touches[0]; if (matin.E.poste === null) sweep(q.clientX, q.clientY, q.clientX - lx, q.clientY - ly, false); lx = q.clientX; ly = q.clientY }, { passive: true })
  for (const ev of ['keydown', 'pointerup', 'touchend']) addEventListener(ev, (e) => { if (!e.target.closest?.('#sound')) audio.gesture() }, { passive: true })

  return {
    sweep,
    update(dt, t, u, p, lvl) {
      if (!drag) { S.orbit += S.orbitV * dt; S.orbitV *= Math.exp(-2.4 * dt) }
      for (let i = 0; i < bulbs.count; i++) if (bulbs.inter[i]) {
        if (bulbs.touch[i] > 0 && bulbs.touch[i] < 1) bulbs.touch[i] = Math.min(1, bulbs.touch[i] + dt * 3.5)
        else if (bulbs.touch[i] === 0 && lvl === 2 && (bulbs.pos[i * 3] - guidePos.x) ** 2 + (bulbs.pos[i * 3 + 1] - guidePos.y) ** 2 + (bulbs.pos[i * 3 + 2] - guidePos.z) ** 2 < 3.2) bulbs.touch[i] = 0.02 // la petite lumière en allume aussi
      }
      for (const s of moving) {
        s.kv += (-60 * s.kick - 5 * s.kv) * dt; s.kick += s.kv * dt
        if (Math.abs(s.kick) < 0.002 && Math.abs(s.kv) < 0.02) { s.kick = 0; moving.delete(s) }
      }
      const showHint = lvl === 3 && !reduced.matches
      for (const b of orn.bellItems) b.hint = showHint && tune[step] === b.i ? 1 : 0
    },
  }
}
