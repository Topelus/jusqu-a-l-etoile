import './style.css'
import * as THREE from 'three'
import { U, clamp, lerp, smooth, damp } from './core.js'
import { STAR, at, uOfP, pOfU, uOfY, stations, stationWeight, stationP, levelStartP, levelOfY, CLIMB_END, PATH_LEN } from './path.js'
import { pickTier, isTouch } from './tier.js'
import { buildTree } from './tree.js'
import { buildBulbs } from './lights.js'
import { buildWorld, hill } from './world.js'
import { buildOrnaments, buildParticles } from './ornaments.js'
import { buildJar, buildDolls, buildGuirlandes, PERSONNAGES, MAINS } from './benin.js'
import { buildMessages, TEXTS, FINAL_TEXT } from './messages.js'
import { buildWish, buildSanta } from './sky.js'
import { takePhoto } from './photo.js'
import { keepouts } from './layout.js'
import { Post } from './post.js'
import { buildUI } from './ui.js'
import { buildCadeaux } from './cadeaux.js'
import { buildMatin } from './matin.js'
import { audio } from './audio.js'

const $ = (s) => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const params = new URLSearchParams(location.search)
const clean = (k) => (params.get(k) || '').replace(/[<>\n]/g, '').trim().slice(0, 22)
const pour = clean('pour'), de = clean('de')
const dedication = pour || de ? [pour && `Pour ${pour}`, de && `${pour ? 'de' : 'De'} ${de}`].filter(Boolean).join(', ') : ''

function fallback(msg) {
  document.body.classList.add('no-webgl')
  $('#fallback').hidden = false; $('#loader')?.remove()
  $('#fallback-why').textContent = msg
  $('#fallback-list').innerHTML = TEXTS.map((t) => `<li>${t}</li>`).join('')
}

async function start() {
  const canvas = $('#scene')
  let renderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }) } catch { return fallback('Ton navigateur ne peut pas afficher la 3D (WebGL 2 est absent ou désactivé). Essaie avec Chrome, Edge, Firefox ou Safari à jour.') }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback('L’affichage 3D s’est interrompu. Recharge la page pour reprendre la montée.') })
  await Promise.all(['600 80px "Grenze Gotisch"', '700 80px "Grenze Gotisch"', '500 20px "Grenze"'].map((f) => document.fonts.load(f, 'Àéè').catch(() => {})))
  await new Promise((r) => setTimeout(r, 30))

  renderer.toneMapping = THREE.NoToneMapping
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  const tier = { ...pickTier(renderer) }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900)
  const T0 = performance.now(), marks = {}, mark = (n) => { marks[n] = Math.round(performance.now() - T0) }
  const bulbs = buildBulbs(tier); mark('ampoules')
  const tree = buildTree(tier, bulbs, keepouts)
  mark('sapin')
  const world = buildWorld(tier); mark('monde')
  const orn = buildOrnaments(tier, tree.tips, renderer, scene)
  const parts = buildParticles(tier.name === 'bas' ? 260 : 460)
  const guide = buildJar(), guirlandes = buildGuirlandes()
  mark('décorations')
  const messages = buildMessages(renderer, dedication); mark('messages')
  const wish = buildWish(), santa = buildSanta(parts)
  const cadeaux = buildCadeaux(parts)
  const aside = stations.map((s) => { // de quel côté du chemin se trouve chaque message, et à quelle distance
    let best = 1e9, bu = s.u; const q = new THREE.Vector3()
    for (let u = s.u; u < s.u + 0.09; u += 0.0005) { at(u, q); const d = Math.hypot(q.x - s.msg.x, q.z - s.msg.z); if (d < best) { best = d; bu = u } }
    const f = at(bu + 0.004).sub(at(bu - 0.004)).setY(0).normalize(), c = at(bu), side = new THREE.Vector3(-f.z, 0, f.x), g = (s.msg.x - c.x) * side.x + (s.msg.z - c.z) * side.z
    return { dir: side.multiplyScalar(g < 0 ? -1 : 1), gap: Math.abs(g) }
  })
  const dolls = buildDolls(aside)
  dolls.phrase = (i) => `${PERSONNAGES[i].nom} : « ${PERSONNAGES[i].dit.replace(/ ([!?:])/g, ' $1')} »`
  scene.add(guide.fly, dolls.group, guirlandes, wish.group, santa.group, tree.group, bulbs.group, world.group, orn.group, parts.mesh, guide.g, messages.group, cadeaux.group)
  for (const g of [tree.group, bulbs.group, world.group, orn.giftMesh, guirlandes]) g.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false })
  const post = new Post(renderer, tier), F = post.final.uniforms

  // ---------- dimensions ----------
  const lune = new THREE.Vector3(); let matin = null
  let dpr = Math.min(devicePixelRatio || 1, tier.dpr, Math.sqrt(tier.pixels / (innerWidth * innerHeight))), W = 0, Hh = 0
  const lens = (w, h) => { const [a, e] = w / h > 1.15 ? [0.613, 0.655] : [0.86, 0.79]; lune.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); U.uMoonDir.value.copy(lune); matin?.lune.copy(lune); world.place(w / h); matin ? matin.place(w / h) : cadeaux.place(w / h); dolls.fit(w / h); camera.aspect = w / h; camera.fov = clamp(lerp(70, 54, (camera.aspect - 0.5) / 0.9), 54, 70); camera.updateProjectionMatrix() }
  function resize(force) {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight
    if (!force && w === W && h === Hh) return
    W = w; Hh = h
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false)
    post.setSize(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)))
    lens(w, h); messages.fit(camera)
  }
  resize(true); addEventListener('resize', () => { resize(); if (!S.awake) poserJarre(camera.aspect < 0.8 ? 1 : 0) })

  // ---------- ambiances ----------
  const A = [
    { fog: 0x2c1a34, d: 0.033, t: 0x8f78a8, b: 0x5a2c1c, g: [2.7, 1.5, 0.6], snow: 0.5, luc: 1, tint: [1, 1, 1], moon: 0.42, sky: 0.0, exp: 1.12, wind: 0.5 },
    { fog: 0x240c12, d: 0.046, t: 0x54303a, b: 0x260f10, g: [2.6, 1.35, 0.5], snow: 0.3, luc: 0, tint: [1.6, 0.95, 0.4], moon: 0, sky: 0.0, exp: 1.05, wind: 0.6 },
    { fog: 0x052624, d: 0.046, t: 0x24605a, b: 0x0c2422, g: [2.2, 1.6, 0.85], snow: 0.3, luc: 0, tint: [0.9, 1.3, 0.8], moon: 0, sky: 0.0, exp: 1.05, wind: 0.6 },
    { fog: 0x2b1030, d: 0.042, t: 0x633470, b: 0x2a1230, g: [2.5, 1.4, 0.95], snow: 0.35, luc: 0, tint: [1.4, 0.9, 1.1], moon: 0.04, sky: 0.1, exp: 1.05, wind: 0.8 },
    { fog: 0x33203e, d: 0.0115, t: 0x6a7cb4, b: 0x34243a, g: [2.3, 1.55, 0.85], snow: 0.6, luc: 1, tint: [1, 1, 1], moon: 0.62, sky: 0.85, exp: 1.05, wind: 1.1 },
    { fog: 0x2a1c34, d: 0.0075, t: 0x54568e, b: 0x2a1c2c, g: [2.4, 1.6, 0.8], snow: 0.5, luc: 0.6, tint: [1, 1, 1], moon: 0.45, sky: 1, exp: 1.0, wind: 1 },
    { fog: 0x3a2030, d: 0.0022, t: 0x44437c, b: 0x2c1c22, g: [0, 0, 0], snow: 0.5, luc: 0.5, tint: [1.2, 0.95, 0.6], moon: 0.26, sky: 1, exp: 1.0, wind: 1 },
  ].map((a) => ({ ...a, fogL: new THREE.Color(a.fog), tL: new THREE.Color(a.t), bL: new THREE.Color(a.b) }))
  const keys = [0, ...stationP.slice(1), CLIMB_END]

  // ---------- état ----------
  const ATTENTE = 9 // secondes laissées au visiteur pour poser sa main
  const S = { p: 0, target: 0, t: 0, awake: false, awakeK: 0, starOn: 0, ignited: null, orbit: 0, orbitV: 0, level: 0, levelLit: [], fade: 0, auto: null, jumpFade: 0, wake: 0, given: [], attente: null, bouge: 0, vu: 0 }
  const cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), ptr: new THREE.Vector2(), ptrS: new THREE.Vector2(), kick: 0 }
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3()
  // au départ, la jarre est posée devant le tronc géant ; [regard, jarre] en paysage puis en portrait
  const OUV = [[[1.1, 3.1, 8], [1.55, 11.6]], [[1.25, 0.75, 8], [1.15, 11.4]]]
  const sleepPos = new THREE.Vector3(), poserJarre = (i) => { const [x, z] = OUV[i][1]; sleepPos.set(x, hill(x, z) + 0.27, z) }
  poserJarre(camera.aspect < 0.8 ? 1 : 0)
  const guidePos = sleepPos.clone()

  const track = $('#track')
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight)
  const scrollP = () => clamp(scrollY / maxScroll())
  const scrollToP = (p) => scrollTo({ top: p * maxScroll(), behavior: 'instant' })
  const main = () => { audio.gesture(); if (S.attente !== null && S.t - S.attente > 0.6) ignite() }
  const setAuto = (a) => { S.auto = a; ui.setAuto(a?.kind === 'climb') }

  const ui = buildUI({
    wake: () => wake(true),
    goLevel: (i) => { audio.gesture(); if (!S.awake) wake(); travel(i === 0 ? 0.0001 : i < 5 ? stationP[i] : CLIMB_END, 1.6 + Math.abs(stationP[Math.min(i, 4)] - S.p) * 6) },
    summit: () => { audio.gesture(); if (!S.awake) wake(); if (S.p > CLIMB_END - 0.004 && S.ignited !== null) { ignite(); return } travel(CLIMB_END, lerp(3, 9, 1 - S.p / CLIMB_END), () => { if (S.ignited !== null) setTimeout(ignite, 500) }) },
    auto: () => { audio.gesture(); if (S.auto?.kind === 'climb') return setAuto(null); if (!S.awake) wake(); if (scrollP() > 0.99) scrollToP(0); setAuto({ kind: 'climb' }) },
    sound: () => audio.toggle(),
    down: () => { matin.ranger(); travel(0.0001, 6) },
    aller: (id) => { audio.gesture(); matin.aller(id) },
    retour: () => { audio.gesture(); if (matin.E.dernier !== null) matin.aube(); else matin.aller(null) },
    suivant: () => { audio.gesture(); if (matin.E.poste === 'cadeaux') { matin.E.dernier ??= S.t; matin.aube() } else matin.suivant() },
    ouvrir: (i) => { audio.gesture(); matin.ouvrir(i) },
    heure: () => { audio.gesture(); matin.lever(matin.E.jourVise ? 0 : 1) },
    main: () => main(), // pas de main posée par un double clic en arrivant
    wish: (name, text) => { // confié au départ, il voyage avec la petite lumière ; confié à la fin, il s'écrit aussitôt
      audio.gesture(); wish.set(name, text); document.body.classList.toggle('has-wish', wish.has)
      if (!wish.has) return
      parts.burst(guidePos, 70, 2.4, { life: 2, s: 0.05, c: [1.8, 0.7, 0.75] })
      if (!S.awake) wake(true)
      if (S.p < CLIMB_END) ui.toast('La jarre emporte ton vœu')
    },
    photo: async () => photo(),
  })
  audio.onchange = (m) => ui.setSound(m)
  matin = buildMatin({ S, cam, camera, world, cadeaux, parts, audio, wish, reduced, ui }); matin.lune.copy(lune); matin.place(camera.aspect)

  function travel(to, dur, done) {
    if (reduced.matches) { scrollToP(to); setAuto(null); done?.(); return }
    setAuto({ kind: 'travel', from: scrollP(), to, t: 0, dur, done })
  }
  function wake(byButton) {
    if (S.awake) return
    S.awake = true; S.wake = S.t
    ui.awake(); audio.wake()
    parts.burst(guidePos, 60, 2.2, { life: 1.8, s: 0.05 })
    lightLevel(0)
    if (byButton && scrollP() < 0.012) travel(Math.min(0.045, stationP[0]), 4.5)
  }
  function lightLevel(l) {
    if (bulbs.light(l, S.t, guidePos)) { S.levelLit[l] = S.t; ui.lit(l); audio.levelUp(l); parts.burst(guidePos, 36, 2.6, { life: 1.6 }) }
  }
  // une main se pose sur la jarre ; elle part du personnage, ou d'ici si on est déjà loin
  function give(i, now) {
    if (S.given[i]) return false
    S.given[i] = true
    const loin = i === 5 || dolls.items[i].center.distanceTo(camera.position) > 12
    const from = loin ? v3.set(i === 5 ? 0 : 0.35, -0.75, -1.6).applyMatrix4(camera.matrixWorld) : dolls.items[i].center
    guide.give(i, from, () => {
      if (i < 5) { dolls.items[i].hop = 1; if (!now) ui.toast(`${dolls.phrase(i)} ${guide.mains === 1 ? 'Une main sur six.' : `${guide.mains} mains sur six.`}`); lightLevel(i) }
      const c = new THREE.Color(MAINS[i]); parts.burst(guidePos, 34, 1.9, { life: 1.4, s: 0.04, c: [c.r * 2 + .3, c.g * 2 + .3, c.b * 2 + .3] }); if (!now) audio.main(i)
      if (i === 5) allume()
    }, now)
    return true
  }
  // le dernier trou : ta main. La jarre pleine déborde et l'étoile s'allume.
  function ignite() {
    if (S.ignited === null) { for (let i = 0; i < 5; i++) give(i, true); give(5, reduced.matches); return }
    allume()
  }
  function allume() {
    if (S.ignited !== null) { if (S.p < 0.99) setAuto({ kind: 'reveal', from: scrollP(), t: 0 }); return }
    S.ignited = S.t
    for (let i = 0; i < 6; i++) bulbs.light(i, S.t, STAR)
    bulbs.startFinale(S.t); ui.lit(5); audio.star()
    parts.burst(STAR, 140, 6, { life: 2.6, s: 0.09, g: -1.2 })
    if (reduced.matches) scrollToP(1); else setAuto({ kind: 'reveal', from: CLIMB_END, t: 0 })
  }

  async function photo() {
    const w = 1080, h = 1350, keep = { W, Hh, dpr }
    S.photo = true
    const setup = (a, b, r) => { W = a; Hh = b; dpr = r; renderer.setPixelRatio(1); renderer.setSize(a, b, false); post.setSize(a, b); lens(a, b) }
    let shot
    try {
      setup(w, h, 1)
      while (S.t - S.ignited < 6) update(1 / 12) // clic très rapide : on laisse les lumières finir de s'allumer
      moved.set(1e3, 0, 0); update(0); moved.set(1e3, 0, 0); update(0); post.render(scene, camera)
      shot = document.createElement('canvas'); shot.width = w; shot.height = h; shot.getContext('2d').drawImage(canvas, 0, 0, w, h)
    } finally { S.photo = false; dpr = keep.dpr; W = Hh = 0; resize(true); moved.set(1e3, 0, 0); update(0); draw() }
    return takePhoto(shot)
  }

  // ---------- défilement ----------
  const stopAuto = () => { if (S.auto && !(S.auto.kind === 'reveal' && S.p > 0.985)) setAuto(null) }
  addEventListener('wheel', stopAuto, { passive: true })
  let ty = null, keySign = 0, keyAt = -9, touche = -1e4
  addEventListener('touchstart', (e) => { ty = e.touches[0].clientY }, { passive: true })
  addEventListener('touchmove', (e) => { if (ty !== null && Math.abs(e.touches[0].clientY - ty) > 14) stopAuto() }, { passive: true })
  addEventListener('keydown', (e) => {
    const avant = touche; touche = performance.now()
    if (S.attente !== null && [' ', 'Enter'].includes(e.key) && (!e.target.closest?.('input,button,a,dialog') || e.target.closest('#poser'))) { // Espace sert aussi à monter : on ne pose la main que sur un appui à part
      e.preventDefault(); if (!e.repeat && touche - avant > 700) main(); return
    }
    if (e.target.closest?.('input,button,a,dialog') && [' ', 'Enter'].includes(e.key)) return
    if (e.target.closest?.('input')) return
    if (document.querySelector('dialog[open]')) return
    if (matin.E.poste !== null) { // devant les cadeaux ou à un poste : les flèches font regarder autour
      const q = { ArrowLeft: [0.09, 0], ArrowRight: [-0.09, 0], ArrowUp: [0, 0.07], ArrowDown: [0, -0.07] }[e.key]
      if (e.key === 'Escape') { if (matin.E.dernier !== null) matin.aube(); else matin.aller(null) } else if (q) { e.preventDefault(); matin.tourner(...q) } else if (['PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) e.preventDefault()
      return
    }
    if (S.p > 0.985 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); S.orbitV += e.key === 'ArrowLeft' ? 0.35 : -0.35; return }
    const step = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5, ' ': 4 }[e.key]
    if (e.key === 'End' || e.key === 'Home') { e.preventDefault(); travel(e.key === 'End' ? CLIMB_END : 0.0001, 5); return }
    if (!step) return
    // « haut » (monter) ou « bas » (défiler) : la première flèche utilisée au sol devient celle qui monte
    e.preventDefault(); stopAuto()
    if (e.key !== ' ' && (keySign === 0 || (S.target < 0.002 && S.t - keyAt > 1.2))) keySign = Math.sign(step)
    keyAt = S.t
    const dir = e.key === ' ' ? (e.shiftKey ? -step : step) : step * keySign
    scrollBy({ top: dir * 0.0085 * maxScroll(), behavior: 'instant' })
  })

  // ---------- boucle ----------
  let frame = 0
  const moved = new THREE.Vector3(1e3, 0, 0)
  const locals = [...orn.bellItems, ...orn.caneItems].map((i) => i.g).concat(orn.flakeItems.map((i) => i.m))
  let jourUI = false
  let faceTick = 0, envFor = null, envSwap = 0
  const stops = [0, ...stationP, CLIMB_END, 1]
  let shownStop = 0

  function progress(dt) {
    const a = S.auto
    if (a) {
      if (a.kind === 'climb') {
        const p = scrollP()
        if (p >= CLIMB_END - 0.0005) { setAuto(null); if (S.ignited !== null) ignite() } else { a.p = (a.p ?? p) + dt * (CLIMB_END / 74); scrollToP(a.p) }
      } else {
        a.t += dt
        const dur = a.dur ?? 11, k = clamp(a.t / dur), e = a.kind === 'reveal' ? k : k * k * (3 - 2 * k)
        const to = a.to ?? 1
        S.exact = a.from + (to - a.from) * e
        scrollToP(S.exact)
        if (k >= 1) { const d = a.done; setAuto(null); d?.() }
      }
    }
    S.target = scrollP()
    if (S.ignited === null) { // la montée s'arrête devant la jarre ; un défilement trop long revient ici dès qu'il se pose
      if (S.target !== S.vu) { S.vu = S.target; S.bouge = S.t }
      if (S.target > CLIMB_END + 0.002 && !S.auto && S.t - S.bouge > 0.18) scrollToP(CLIMB_END)
      S.target = Math.min(S.target, CLIMB_END)
    }
    if (reduced.matches) {
      let best = 0; stops.forEach((s, i) => { if (Math.abs(s - S.target) < Math.abs(stops[best] - S.target)) best = i })
      if (best !== shownStop) { S.fade = Math.min(1, S.fade + dt * 4); if (S.fade >= 1) { shownStop = best; S.p = stops[best] } } else S.fade = Math.max(0, S.fade - dt * 3)
      if (S.target > 0.004) S.p = stops[shownStop]
    } else S.p = Math.abs(S.target - S.p) < 1e-5 ? S.target : damp(S.p, S.target, 5.5, dt)
    if (!S.awake && S.target > 0.004) wake()
    // le dernier trou attend la main du visiteur ; sans elle, l'étoile finit par s'allumer seule
    if (S.awake && S.ignited === null && !S.given[5] && S.p > CLIMB_END - 0.006) {
      if (S.attente === null) { if (!guide.busy()) S.attente = S.t } else if (document.querySelector('dialog[open]')) S.attente += dt
      else if (S.t - S.bouge < 0.15) S.attente = Math.max(S.attente, S.t - 0.5) // il défile encore : le décompte attend
      else if (S.t - S.attente > ATTENTE) ignite()
    } else S.attente = null
    guide.attend = S.attente !== null
  }

  const matinBase = {}
  function update(dt) {
    S.t += dt
    const t = S.t
    progress(dt)
    const p = S.p, u = uOfP(Math.min(p, CLIMB_END))
    const r = clamp((p - CLIMB_END) / (1 - CLIMB_END)), k = smooth(0.12, 1, r)
    S.awakeK = damp(S.awakeK, S.awake ? 1 : 0, p > 0.03 ? 9 : 1.6, dt) // si on défile vite, elle nous rattrape
    S.starOn = damp(S.starOn, S.ignited !== null ? 1 : 0, 2, dt)

    // caméra
    at(u, cam.pos); at(Math.min(1, u + 6.8 / PATH_LEN), cam.look)
    if (u > 1 - 6.8 / PATH_LEN) cam.look.addScaledVector(v1.copy(at(1)).sub(at(0.985)).normalize(), (u + 6.8 / PATH_LEN - 1) * PATH_LEN)
    if (p < 0.03) cam.look.lerp(v1.set(...OUV[camera.aspect < 0.8 ? 1 : 0][0]), 1 - smooth(0.004, 0.03, p)) // au départ : la jarre, le tronc géant et les premières branches
    cam.look.lerp(STAR, smooth(0.9, 1, u))
    let sw = 0, si = -1
    stations.forEach((s, i) => { const w = stationWeight(i, u); if (w > sw) { sw = w; si = i } })
    if (si >= 0) cam.look.lerp(v1.copy(stations[si].msg).setY(stations[si].msg.y - (si === 3 ? 0.32 : 0) - (camera.aspect < 0.95 && si ? 0.5 : 0)), sw)
    let fov = clamp(lerp(70, 54, (camera.aspect - 0.5) / 0.9), 54, 70)
    let vx = camera.aspect < 0.8 ? 0.055 * (1 - smooth(0, 0.4, r)) : 0, vy = 0 // en portrait, on laisse la place au repère de progression
    if (r > 0) {
      const wide = camera.aspect > 1.15
      const tanH = Math.tan((camera.fov * Math.PI) / 360)
      const roomy = !wide && (wish.has || S.photo) // en portrait, on recule un peu pour laisser le ciel au vœu
      const D = Math.max((wide ? 41.5 : 39) / tanH, (wide ? 0 : 25) / (tanH * camera.aspect)) * (roomy ? (S.photo ? 1.3 : 1.22) : 1)
      const az = 13.6 + 0.9 * k + (S.orbit + Math.sin(t * 0.09) * 0.22 * smooth(0.95, 1, r))
      const rad = lerp(9, D, Math.pow(k, 1.7)), y = lerp(62.4, 15, smooth(0.08, 1, k))
      v1.set(Math.sin(az) * rad, y, Math.cos(az) * rad); v2.set(0, lerp(STAR.y, wide ? 29.6 : 31, smooth(0, 0.92, k)), 0)
      cam.pos.copy(v1); cam.look.copy(v2)
      if (wide) vx = -0.17 * smooth(0.55, 1, k); else vy = (S.photo ? -0.13 : wish.has ? -0.07 : -0.045) * smooth(0.55, 1, k)
    }
    const base = matinBase; base.pos = cam.pos; base.look = cam.look; base.fov = fov; base.vx = vx; base.vy = vy
    const ailleurs = !S.photo && matin.camera(dt, t, base); vx = base.vx; vy = base.vy
    if (Math.abs(camera.fov - base.fov) > 0.001) { camera.fov = base.fov; camera.updateProjectionMatrix() }
    if (!reduced.matches) {
      cam.ptrS.x = damp(cam.ptrS.x, cam.ptr.x, 3, dt); cam.ptrS.y = damp(cam.ptrS.y, cam.ptr.y, 3, dt)
      const kP = 1 - 0.55 * sw
      v1.copy(cam.look).sub(cam.pos).setY(0).normalize(); v2.set(-v1.z, 0, v1.x)
      const amp = ailleurs ? 0.12 : r > 0.3 ? 3 : 0.34
      cam.pos.addScaledVector(v2, cam.ptrS.x * amp * kP + Math.sin(t * 0.5) * 0.05); cam.pos.y += cam.ptrS.y * amp * 0.6 * kP + Math.sin(t * 0.73) * 0.04
      if (p < 0.05) cam.pos.y = Math.max(cam.pos.y, 1.1)
    }
    camera.position.copy(cam.pos); camera.up.set(0, 1, 0); camera.lookAt(cam.look)
    if (vx || vy) camera.setViewOffset(W, Hh, vx * W, vy * Hh, W, Hh); else if (camera.view) camera.clearViewOffset()
    camera.updateMatrixWorld()

    // petite lumière
    at(Math.min(1, u + 4.3 / PATH_LEN), v1)
    v1.y += 0.12 + Math.sin(t * 1.7) * 0.16; v1.x += Math.sin(t * 1.1) * 0.22; v1.z += Math.cos(t * 0.9) * 0.22
    v2.set(-(cam.look.z - cam.pos.z), 0, cam.look.x - cam.pos.x).normalize()
    v1.addScaledVector(v2, cam.ptrS.x * 0.9 + 0.55 * (1 - sw)); v1.y += cam.ptrS.y * 0.6
    if (si >= 0) { // à côté du message, pour l'éclairer
      const s = stations[si], hw = Math.min(camera.aspect < 0.95 ? 1.05 : 1.9, messages.items[si].pivot.scale.x * messages.items[si].w * 0.52)
      v3.copy(s.msg).addScaledVector(s.dir, -0.95).addScaledVector(s.right, -dolls.items[si].side * hw * 0.72 + Math.sin(t * 0.55) * 0.16); v3.y += messages.items[si].top * messages.items[si].pivot.scale.x + (camera.aspect < 0.95 ? 0.12 : si > 2 ? 0.08 : 0.22) + Math.sin(t * 1.3) * 0.07
      v1.lerp(v3, smooth(0.15, 0.8, sw))
    }
    if (u > 0.96) { v1.lerp(v3.copy(STAR).addScaledVector(v2.copy(cam.pos).sub(STAR).normalize(), 5.3), smooth(0.96, 1, u)); v1.y -= 0.3 * smooth(0.96, 1, u) }
    v1.lerp(sleepPos, 1 - S.awakeK)
    if (S.ignited !== null) v1.lerp(STAR, smooth(0, 0.9, t - S.ignited))
    const speed = guidePos.distanceTo(v1)
    guidePos.lerp(v1, reduced.matches ? 1 : 1 - Math.exp(-7 * dt))
    guide.g.position.copy(guidePos)
    const gk = lerp(0.36 + 0.09 * Math.sin(t * 2.2), 1, S.awakeK) * (S.ignited !== null ? 1 - smooth(0.4, 1.1, t - S.ignited) : 1)
    guide.set(gk); guide.g.visible = gk > 0.01
    if (wish.has && gk > 0.1 && Math.random() < dt * 16) parts.emit(v3.set(Math.sin(t * 4.2) * 0.3, Math.cos(t * 3.1) * 0.22, Math.cos(t * 4.2) * 0.3).add(guidePos), v2.randomDirection().multiplyScalar(0.12), { life: 1.1, s: 0.034, g: -0.1, c: [2.2, 0.75, 0.8] })
    guide.update(dt, t, guidePos, camera, reduced.matches)
    // tant qu'un trou reste ouvert, la lumière s'en échappe
    const fuite = 6 - guide.mains
    if (gk > 0.1 && Math.random() < dt * fuite * 9) { const i = Math.floor(Math.random() * 6); if (!guide.plugged(i)) { v3.copy(guide.holes[i]).applyAxisAngle(camera.up, guide.S.spin); parts.emit(v2.copy(v3).multiplyScalar(0.27).add(guidePos), v3.multiplyScalar(0.55), { life: 1.5, s: 0.03, g: -0.7, drag: 0.8, c: [2.4, 1.35, 0.5] }) } }
    if (S.awake && gk > 0.1 && Math.random() < dt * (8 + speed * 60)) parts.emit(guidePos, v3.randomDirection().multiplyScalar(0.25), { life: 1.3, s: 0.026, g: -0.25 })

    // allumage des niveaux au passage
    if (S.awake) for (let i = 0; i < 5; i++) if (p > stationP[i] - (i ? 0.022 : 0.012)) give(i, reduced.matches)
    if (S.awake && p > CLIMB_END - 0.02) lightLevel(5)
    const lvl = p > CLIMB_END - 0.03 ? 5 : levelOfY(at(u, v3).y)
    if (lvl !== S.level) S.level = lvl
    const open3 = u < uOfY(28.6)
    bulbs.update(t, dt, reduced.matches ? 0 : S.ignited !== null ? 1.4 : 0.7, open3)

    // ambiance
    let a0 = A[0], a1 = A[0], f = 0
    for (let i = 0; i < 5; i++) if (p >= keys[i]) { a0 = A[i]; a1 = A[i + 1]; f = smooth(0, 1, (p - keys[i]) / (keys[i + 1] - keys[i])) }
    if (r > 0) { a0 = A[5]; a1 = A[6]; f = smooth(0, 0.62, k) }
    const L = (n) => lerp(a0[n], a1[n], f)
    U.uFogC.value.copy(a0.fogL).lerp(a1.fogL, f)
    U.uFogD.value = Math.exp(lerp(Math.log(a0.d), Math.log(a1.d), f))
    const litK = 0.62 + 0.38 * (S.levelLit[lvl] ? smooth(0, 1.6, t - S.levelLit[lvl]) : 0)
    U.uAmbT.value.copy(a0.tL).lerp(a1.tL, f).multiplyScalar(litK); U.uAmbB.value.copy(a0.bL).lerp(a1.bL, f).multiplyScalar(litK)
    const mo = L('moon'); U.uMoonC.value.setRGB(mo * 0.86, mo * 0.92, mo * 1.12)
    const gc = [0, 1, 2].map((i) => lerp(a0.g[i], a1.g[i], f) * gk * (0.8 + 0.035 * guide.mains) * (1 + 0.06 * Math.sin(t * 5.3)))
    U.uGuideC.value.setRGB(...gc); U.uGuideP.value.copy(guidePos)
    const so = S.starOn * (1 + 0.05 * Math.sin(t * 1.7))
    U.uStarC.value.setRGB(1.7 * so, 1.12 * so, 0.5 * so)
    U.uTreeGlow.value = S.starOn * 0.72 * smooth(0.1, 0.7, k)
    bulbs.halo.material.uniforms.uBokeh.value = 1 - smooth(0.06, 0.35, k); U.uTime.value = t; U.uWind.value = reduced.matches ? 0 : L('wind')
    world.skyU.uClear.value = L('sky'); world.skyU.uAurora.value = S.starOn * smooth(0.15, 0.8, k) * 0.85
    U.uVue.value = smooth(0.35, 0.8, k)
    matin.lumiere(dt, t, k, F); if (matin.E.jour > 0.02 !== jourUI) { jourUI = !jourUI; ui.matin(jourUI) }
    world.far.visible = U.uFogD.value < 0.032
    world.snowU.uAmount.value = L('snow'); world.snowU.uLuciole.value = L('luc')
    if (world.far.visible) world.update(t, reduced.matches || S.photo)
    world.snowU.uTint.value.setRGB(...[0, 1, 2].map((i) => lerp(a0.tint[i], a1.tint[i], f)))
    world.snowU.uBox.value = lerp(22, 90, smooth(0.2, 0.9, k)); world.snowU.uSize.value = lerp(0.04, 0.05, k)
    orn.star.mat.uniforms.uLit.value = (p > CLIMB_END - 0.05 ? 0.03 + 0.025 * Math.sin(t * 3) : 0.02) + 2.6 * S.starOn; orn.star.glow.material.uniforms.uOn.value = S.starOn * 1.15 + (S.ignited !== null ? 1.5 * Math.exp(-(t - S.ignited) * 1.4) : 0)
    orn.star.glow.material.uniforms.uSize.value = lerp(8, 17, k)
    orn.star.mesh.rotation.y = 13.6 + 0.9 * k + (reduced.matches ? 0 : Math.sin(t * 0.5) * 0.14)

    if (r > 0.9 && S.moonPass) { S.moonPass = false; santa.F.next = Math.min(santa.F.next, t + (wish.has ? 5 : 2)) }
    // le ciel : traîneau devant la lune près de la cime, puis au-dessus du sapin illuminé
    if (!reduced.matches && !S.photo && !santa.F.on && t > santa.F.next && matin.E.jour === 0) { // au matin, il est rentré
      if (p > 0.742 && p < 0.815) { const m = U.uMoonDir.value; santa.fly({ az: Math.atan2(m.x, m.z), el: Math.asin(m.y) - 0.01, sweep: 0.5, dur: 9, len: camera.aspect > 1.15 ? 52 : 40, arch: 0.02 }); S.moonPass = true; audio.sleigh(8) }
      else if (r > 0.97) { const wide = camera.aspect > 1.15; santa.fly({ az: 14.5 + Math.PI + S.orbit, el: wide ? 0.3 : 0.27, sweep: wide ? 0.95 : 0.5, dur: wide ? 15 : 12, len: wide ? 46 : 38, arch: 0.07, dir: santa.F.passes % 2 ? -1 : 1 }); audio.sleigh(9) }
    }
    santa.update(dt, t, camera)
    if (wish.update(t, r, camera, W, Hh, reduced.matches || S.photo)) audio.wish()

    // décorations
    orn.updateBalls(t, Math.min(dt, 0.033), false, camera)
    for (const it of [...orn.bellItems, ...orn.caneItems]) {
      it.v += (-46 * it.a - 2.2 * it.v) * Math.min(dt, 0.033); it.a += it.v * Math.min(dt, 0.033); it.lit = Math.max(0, it.lit - dt * 1.6)
      it.g.rotation.z = it.a + (it.lean || 0) + (reduced.matches ? 0 : Math.sin(t * 0.9 + it.i) * 0.02); it.m.material.uniforms.uLit.value = it.lit * 0.9 + (it.hint || 0) * (0.35 + 0.3 * Math.sin(t * 5))
    }
    for (const it of orn.flakeItems) { it.spin = Math.max(0, it.spin - dt * 0.9 * (0.3 + it.spin)); it.ang = (it.ang || 0) + it.spin * dt * 5; it.m.rotation.y = it.base + it.ang + Math.sin(t * 0.4 + it.r * 9) * 0.35 }
    messages.items.forEach((m, i) => { // une fois lu, le message s'écarte pour laisser passer la caméra
      const a = aside[i], d = Math.hypot(cam.pos.x - stations[i].msg.x, cam.pos.z - stations[i].msg.z), k = 1 - smooth(1.9, 4.1, d)
      const ecart = Math.max(0, m.w * 0.5 * m.pivot.scale.x + 0.75 - a.gap) * k
      m.pivot.position.copy(stations[i].msg).addScaledVector(a.dir, ecart); m.pivot.position.y += (i ? 0.5 : 3.2) * k
      const it = dolls.items[i]; it.hop = Math.max(0, it.hop - dt * 1.1); it.lit = Math.max(0, it.lit - dt * 0.5)
      it.g.visible = m.pivot.visible
      it.g.position.copy(it.home).addScaledVector(a.dir, ecart * 1.1); it.g.position.y += Math.abs(Math.sin(it.hop * 9.4)) * 0.22 * it.hop; it.center.copy(it.g.position); it.center.y += 0.7
      it.g.rotation.z = reduced.matches ? 0 : Math.sin(t * 0.8 + i * 2) * 0.025; it.m.material.uniforms.uLit.value = 0.1 + it.lit
    })
    messages.items.forEach((m, i) => { m.vel += (-26 * m.swing - 1.7 * m.vel) * Math.min(dt, 0.033); m.swing += m.vel * Math.min(dt, 0.033); m.g.rotation.z = m.swing * 0.5 + (reduced.matches ? 0 : Math.sin(t * 0.7 + i) * 0.012); m.g.rotation.x = m.swing; m.show(smooth(0.1, 0.75, stationWeight(i, u)) * (r > 0 ? 0 : 1)); m.pivot.visible = r < 0.3 && m.pivot.position.distanceToSquared(cam.pos) < 1200 })
    play?.update(dt, t, u, p, lvl)
    parts.update(dt)
    // le tri du feuillage peut sauter une image, sauf si la caméra saute
    if (++frame % tier.sortEvery === 0 || moved.distanceToSquared(cam.pos) > 0.6) { tree.update(camera, smooth(0.2, 0.6, k)); moved.copy(cam.pos) }
    dolls.group.visible = guirlandes.visible = messages.group.visible = k < 0.98 // cachés par les branches, vus de dehors
    if (frame % 12 === 0) for (const o of locals) o.visible = o.position.distanceToSquared(cam.pos) < (r > 0.02 ? 1e9 : 900) && k < 0.98

    // netteté
    const fd = r > 0 ? lerp(8, 90, k) : lerp(guidePos.distanceTo(cam.pos), si >= 0 ? stations[si].msg.distanceTo(cam.pos) : 5, smooth(0.1, 0.6, sw))
    F.focus.value = damp(F.focus.value, fd, r > 0 ? 20 : 6, dt); U.uFocus.value = F.focus.value
    F.dof.value = lerp(1, 0, smooth(0.1, 0.5, k)) * lerp(1, 0.8, sw)
    if (k > 0.8) matin.net(F, smooth(0.8, 1, k))
    U.uFocus.value = F.focus.value
    F.exposure.value = L('exp') + (S.ignited !== null ? 0.9 * Math.exp(-(t - S.ignited) * 2.2) : 0)
    F.bloom.value = 0.062; F.time.value = t % 7; F.fade.value = Math.max(S.fade, matin.E.fade)
    // les cadeaux : présents dès que le sapin se voit de dehors
    cadeaux.group.visible = k > 0.35
    if (cadeaux.group.visible) {
      const pres = matin.E.poste === 'cadeaux' ? matin.E.k : matin.E.poste === null ? 1 - matin.E.k : 0
      cadeaux.update(dt, t, pres, smooth(0.9, 1, k) * (S.photo ? 0 : 1), reduced.matches); matin.suite(dt, t)
      if (matin.E.poste === 'cadeaux') cadeaux.items.forEach((it, i) => { v1.copy(it.centre).project(camera); v2.copy(it.centre).applyMatrix4(camera.matrixWorldInverse); ui.boite(i, (v1.x + 1) * W / 2, (1 - v1.y) * Hh / 2, Math.max(26, it.w * 0.62 * it.g.scale.x * Hh / (2 * -v2.z * Math.tan(camera.fov * Math.PI / 360)))) })
    }
    ui.update({ p, u, r, k, lvl, target: S.target, awake: S.awake, ignited: S.ignited !== null, station: sw > 0.5 ? si : -1, poste: matin.E.poste, attente: S.attente === null ? null : clamp((t - S.attente) / ATTENTE), t })
    audio.update(dt, p, U.uWind.value)
  }

  // reflets : on suit la grosse boule la plus proche, une face par image
  function reflections() {
    const every = tier.envEvery
    if (++faceTick % every || S.p > 0.97) return
    if (!envFor || envSwap === 0) {
      let best = 1e9; const f = v1.copy(cam.look).sub(cam.pos).normalize()
      for (const b of orn.balls) { if (!b.hero) continue; v2.copy(b.now).sub(cam.pos); const d = v2.length(); const s = d + (v2.dot(f) < 0 ? 12 : 0); if (s < best) { best = s; envFor = b } }
      if (S.p > CLIMB_END - 0.03) envFor = { now: v3.copy(STAR).addScaledVector(v2.copy(cam.pos).sub(STAR).normalize(), 2.8).clone() }
      if (S.p < CLIMB_END - 0.03 && best > 16) { envFor = null; return } // aucune grosse boule assez proche
      tree.updateEnv(envFor.now)
    }
    envSwap = orn.captureFace(envFor.now, true) ? 0 : 1
  }
  function draw() { reflections(); matin.ombres(renderer, scene); post.render(scene, camera) }

  // ---------- interactions ----------
  const { buildPlay } = await import('./play.js')
  const play = buildPlay({ monuments: world.monuments, canvas, camera, cam, S, bulbs, tree, orn, parts, messages, guidePos, audio, ui, ignite, wake, reduced, santa, dolls, give, matin, cadeaux })

  // ---------- qualité adaptative ----------
  // La définition suit la machine : mesurée avant l'affichage, puis corrigée en moins d'une seconde quand ça ralentit.
  let acc = 0, cnt = 0, js = 0, calme = 0, hausses = 0, gels = 0, pire = 0, essai = 0, bride = false
  const stat = { fps: 0 }
  // plancher de netteté : plus haut pour la vue finale, qu'on contemple ; plus bas seulement si la machine est à la peine
  let urgence = false
  const bornes = () => { const px = (canvas.clientWidth || innerWidth) * (canvas.clientHeight || innerHeight); const max = Math.min(devicePixelRatio || 1, tier.dpr, Math.sqrt(tier.pixels / px)); return [Math.min(max, Math.max(0.5, Math.sqrt((S.p > 0.9 ? 8e5 : urgence ? 3.8e5 : 5.6e5) / px))), max] }
  const definir = (r) => { const [lo, hi] = bornes(); r = clamp(r, lo, hi); if (Math.abs(r - dpr) < 0.03) return false; dpr = r; resize(true); return true }
  function etalonner() { // quelques images rendues à blanc, en attendant vraiment la carte graphique
    const gl = renderer.getContext(), px = new Uint8Array(4), mesure = (n) => { const a = performance.now(); for (let i = 0; i < n; i++) { post.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) } return (performance.now() - a) / n }
    mesure(1); const ms = mesure(3); stat.etalon = ms
    if (ms > 13) definir(dpr * Math.max(0.5, Math.sqrt(12 / ms)))
    if (ms > 45) { urgence = true; tier.lod = tier.lod.map((v) => v * 0.8) }
  }
  let enFinale = false
  function adapt(raw) {
    if (S.p > 0.97 !== enFinale) { enFinale = !enFinale; if (enFinale && !S.photo && dpr < bornes()[0]) { definir(bornes()[0]); gels = 1; acc = cnt = js = 0 } }
    if (document.hidden || raw > 0.4) return
    acc += raw; cnt++; pire = Math.max(pire, raw * 1000)
    if (acc < 0.7 || cnt < 6) return
    const ms = (acc / cnt) * 1000, busy = js / cnt, long = acc, trente = ms > 32 && ms < 35 && pire < 38; acc = cnt = js = pire = 0; stat.fps = 1000 / ms; stat.js = busy
    if (gels > 0) { gels--; return } // l'image qui suit un changement est toujours plus lente
    // 30 images/s bien régulières : souvent l'économie d'énergie du navigateur. Un essai suffit pour le savoir ; si baisser
    // la définition n'y change rien, on rend sa finesse à l'image et on garde cette cadence.
    if (trente && !bride) { if (essai) { bride = true; definir(essai); gels = 1; return } essai = dpr; if (definir(dpr * 0.8)) { gels = 1; return } bride = true }
    else if (!trente) essai = 0
    if (ms < 18.5 || (bride && ms < 35)) { // à l'aise depuis un moment : on rend un peu de finesse, sans jouer au yoyo
      calme += long
      if (calme > 6 && hausses < 3 && definir(dpr * 1.12)) { hausses++; calme = 0; gels = 1 }
      return
    }
    calme = 0
    if (ms < 21.5) return
    gels = 1
    if (busy > ms * 0.55 && tier.sortEvery < 5) { tier.sortEvery++; tier.envEvery += 3; if (tier.lod[0] > 2.6) tier.lod = tier.lod.map((v) => v * 0.85); return } // processeur saturé
    if (definir(dpr * clamp(Math.sqrt(17 / ms), 0.7, 0.9))) return
    if (ms > 34 && !urgence) { urgence = true; return }
    if (tier.lod[0] > 2.4) tier.lod = tier.lod.map((v) => v * 0.8)
    else if (tier.envEvery < 20) tier.envEvery = 20
    else if (post.final.defines?.DOF) { post.final.defines = {}; post.final.needsUpdate = true }
  }
  let last = 0, running = false
  function loop(now) {
    requestAnimationFrame(loop)
    const raw = Math.min(1, (now - last) / 1000 || 0.016); last = now
    if (!running) return
    const a = performance.now()
    update(Math.min(0.07, raw)); draw(); js += performance.now() - a; adapt(raw)
  }

  // préchauffage des shaders derrière l'écran de chargement
  history.scrollRestoration = 'manual'; scrollTo(0, 0)
  document.body.classList.add('ready')
  world.far.visible = true; S.p = 0
  update(0.016)
  renderer.setRenderTarget(post.rt)
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 6000))]).catch(() => {})
  renderer.setRenderTarget(null); mark('shaders')
  for (let i = 0; i < 3; i++) { update(0.016); draw(); await new Promise((r) => setTimeout(r, 10)) }
  etalonner(); draw()
  mark('premières images')
  running = true; requestAnimationFrame(loop)
  audio.charger()
  setTimeout(() => { $('#loader').classList.add('gone'); setTimeout(() => $('#loader').remove(), 900) }, 120)

  if (import.meta.env.DEV) {
    window.D = { A, update, draw, matin, cadeaux, OUV, poserJarre, guide, dolls, give, ignite, aside, wish, santa, photo, marks, THREE, S, U, tree, bulbs, camera, renderer, post, world, orn, messages, tier, stat, stationP, levelStartP, CLIMB_END, stations, cam, play, audio, guidePos, get dpr() { return dpr },
      // avance la simulation sans attendre l'horloge, pour vérifier chaque niveau
      go(p, secs = 3) { running = false; S.awake || wake(); setAuto(null); scrollToP(p); S.target = p; S.p = p; for (let i = 0; i < secs * 30; i++) { scrollToP(p); S.p = p; update(1 / 30) } for (let i = 0; i < 7; i++) reflections(); draw() },
      run() { running = true },
      stop() { running = false },
      size(w, h, d = 1) { dpr = d; canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; resize(true) },
      async shot(n) { draw(); const b = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88)); await fetch('/__shot?n=' + n, { method: 'POST', body: b }) },
      bench(p, n = 30) { this.go(p, 1); const gl = renderer.getContext(), px = new Uint8Array(4), a = performance.now(); let c = 0; for (let i = 0; i < n; i++) { const s = performance.now(); S.p = p; update(0.016); draw(); c += performance.now() - s; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) } return { p: +p.toFixed(2), ms: +((performance.now() - a) / n).toFixed(1), cpu: +(c / n).toFixed(1), ktris: Math.round(tree.stats.tris / 1000), n: tree.stats.near + tree.stats.mid + tree.stats.far } } }
  }
}
start().catch((e) => { console.error(e); fallback('La scène n’a pas pu démarrer. Recharge la page, ou essaie avec un autre navigateur.') })
