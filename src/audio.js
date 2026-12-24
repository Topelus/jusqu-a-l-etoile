// La musique (« Mon beau sapin », traditionnel, domaine public) est synthétisée d'avance par outils/musique.js, puis lue en boucle :
// une fois lancée, elle ne dépend plus du rythme des images. Les bruitages sont des échantillons calculés ici, une source par note.
import urlMontee from './son/montee.mp3?url'
import urlFinale from './son/finale.mp3?url'
import { AIR, TEMPS } from './cadeaux.js'
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]
// repères des deux fichiers, en secondes : un couplet dure 36 s
const COUPLET = 36, DEBUT = 1.82, BOUCLE = [5.42, 77.42], FINALE = 0.2, VOLUME = 0.625

let ctx = null, master, sfx, mus, noise, wind, windAt = 0
let muted = true, userMuted = false, grand = false, t0 = null, lastBulb = 0, lastSnow = 0
const pending = [], sons = {}, lames = new Map()

// décodage hors du fil principal ; à 32 kHz, la mémoire reste raisonnable sur téléphone
async function charger(nom, url) {
  try {
    const r = await fetch(url); if (!r.ok) return
    const octets = await r.arrayBuffer()
    try { sons[nom] = await new OfflineAudioContext(2, 1, 32000).decodeAudioData(octets.slice(0)) } catch { if (ctx) sons[nom] = await ctx.decodeAudioData(octets) }
    if (nom === 'montee') jouer()
  } catch { /* sans réseau, la montée reste jouable sans musique */ }
}
function boucle(son, [a, b], t, depuis) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = son; s.loop = true; s.loopStart = a; s.loopEnd = b
  s.connect(g).connect(mus); s.start(t, depuis); s.g = g; return s
}
let piste = null
function jouer() {
  if (!ctx || piste || !sons.montee) return
  const t = Math.max(ctx.currentTime + .1, 0.9); t0 = t; piste = boucle(sons.montee, BOUCLE, t, 0)
  if (grand) ampleur()
}
// à l'étoile, la version ample prend le relais au même endroit de la mélodie
function ampleur() {
  if (!piste || !sons.finale) return
  const t = ctx.currentTime + .15, ph = (((t - t0 - DEBUT) % COUPLET) + COUPLET) % COUPLET
  const s = boucle(sons.finale, [FINALE, FINALE + COUPLET], t, FINALE + ph)
  s.g.gain.setValueAtTime(0, t); s.g.gain.linearRampToValueAtTime(1, t + 1.2)
  piste.g.gain.setValueAtTime(1, t); piste.g.gain.linearRampToValueAtTime(0, t + 1.2); piste.stop(t + 1.3); piste = s
}

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }) // de la marge quand la machine est chargée
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4
  master = ctx.createGain(); master.gain.value = 0; master.connect(comp).connect(ctx.destination)
  mus = ctx.createGain(); mus.gain.value = VOLUME; mus.connect(master)
  const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * t); d[i] = lp * (1 - t) ** 3 } }
  const conv = ctx.createConvolver(), rev = ctx.createGain(); conv.buffer = ir; rev.gain.value = .55
  sfx = ctx.createGain(); sfx.connect(master); sfx.connect(rev).connect(conv).connect(master)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  const ws = ctx.createBufferSource(); ws.buffer = noise; ws.loop = true
  const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 1.1
  wind = ctx.createGain(); wind.gain.value = 0; wind.f = wf; ws.connect(wf).connect(wind).connect(master); ws.start()
  jouer()
}
// une lame : quelques harmoniques qui s'éteignent chacune à son rythme, calculées une seule fois par note
function lame(cle, f, list, d) {
  if (lames.has(cle)) return lames.get(cle)
  const sr = ctx.sampleRate, n = Math.floor(sr * d), b = ctx.createBuffer(1, n, sr), x = b.getChannelData(0)
  for (const [r, k, dd] of list) {
    const w = 2 * Math.PI * f * r / sr; if (f * r > 14000) continue
    const q = Math.exp(-6.2 / (sr * d * dd)), c = 2 * Math.cos(w); let a = 0, z = Math.sin(w), e = k
    for (let i = 0; i < n && e > 1e-4; i++) { x[i] += a * e; const y = c * z - a; a = z; z = y; e *= q }
  }
  const m = Math.floor(sr * .003); for (let i = 0; i < m; i++) x[i] *= i / m
  lames.set(cle, b); return b
}
function frappe(b, t, g, pan = 0) {
  const s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = b; e.gain.value = g; s.connect(e)
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p).connect(sfx) } else e.connect(sfx)
  s.start(t)
}
const glass = (m, t, g) => frappe(lame('v' + m, hz(m), [[1, 1, 1], [2.76, .42, .55], [5.4, .2, .3], [8.9, .08, .16]], 1.8), t, g, (Math.random() - .5) * .7)
const bellTone = (m, t, g) => frappe(lame('c' + m, hz(m), [[.5, .25, 1], [1, 1, 1], [2, .55, .7], [3.01, .3, .5], [4.2, .2, .35], [5.43, .12, .25]], 2.6), t, g)
const gankogui = (haut, t, g) => frappe(lame('g' + haut, haut ? 1046 : 784, [[1, 1, 1], [1.51, .5, .6], [2.67, .3, .4], [4.1, .14, .2]], .5), t, g, -.25)
const grelot = (t, g) => frappe(lame('grelot', 5230, [[1, 1, 1], [1.17, 1, 1], [1.405, 1, 1]], .16), t, g)
function tone(f, t, { g = 0.1, d = 1, a = 0.004 } = {}) {
  const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = f
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(e).connect(sfx); o.start(t); o.stop(t + d + 0.05)
}
function hiss(t, { f = 5000, q = .7, g = .1, d = .4, type = 'bandpass', a = .02 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noise; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const e = ctx.createGain()
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + d)
  s.connect(b).connect(e).connect(sfx); s.start(t, Math.random()); s.stop(t + d + .05)
}
const ready = () => ctx && !muted && ctx.state === 'running'

export const audio = {
  charger: () => charger('montee', urlMontee).then(() => charger('finale', urlFinale)),
  sortie: () => master, etat: () => ({ ctx, piste: !!piste, sons: Object.keys(sons) }),
  onchange: () => {},
  gesture() { if (userMuted) return; if (!ctx) { try { init() } catch { return } } if (ctx.state !== 'running') ctx.resume(); if (muted) this.set(false); while (pending.length && ctx) pending.shift()() },
  set(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, m ? .08 : .5); this.onchange(m); if (m) setTimeout(() => muted && ctx?.suspend(), 600) },
  toggle() { if (muted) { userMuted = false; this.gesture() } else { userMuted = true; this.set(true) } },
  wake() { const f = () => { const t = ctx.currentTime + .05; [60, 64, 67, 72, 76, 79].forEach((m, i) => glass(m + 12, t + i * .09, .05)); hiss(t, { f: 7000, g: .02, d: 1.4 }) }; ready() ? f() : pending.push(() => setTimeout(f, 60)) },
  levelUp(l) { if (!ready()) return; const t = ctx.currentTime; [0, 2, 4, 5, 7, 9].forEach((k, i) => glass(PENTA[Math.min(10, k + (l % 3))] + 12, t + .1 + i * .075, .035)); hiss(t + .1, { f: 8200, g: .012, d: 1.6, a: .5 }) },
  star() { if (!ctx) return; const t = ctx.currentTime; grand = true; ampleur() // la mélodie continue, avec plus d'ampleur
    tone(hz(36), t + .3, { g: .3, d: 3.5, a: .02 }); hiss(t, { f: 3000, g: .06, d: 3.4, a: .5, type: 'highpass' })
    for (let i = 0; i < 18; i++) glass([60, 64, 67][i % 3] + 12 * Math.floor(i / 3 / 1.5) + 12, t + .35 + i * .07, .045) },
  ball(r, k) { if (!ready()) return; const m = PENTA[Math.max(0, Math.min(8, Math.round((1.5 - r) * 7)))] + 12; glass(m, ctx.currentTime, .05 + .09 * k) },
  bell(i) { if (!ready()) return; const t = ctx.currentTime; bellTone([72, 74, 76, 77, 79][i], t, .16)
    mus.gain.cancelScheduledValues(t); mus.gain.setTargetAtTime(.22 * VOLUME, t, .12); mus.gain.setTargetAtTime(VOLUME, t + 2.6, .9) }, // la musique s'efface pendant qu'on joue
  gong(i) { if (!ready()) return; const t = ctx.currentTime; gankogui(false, t, .13); gankogui(true, t + .2, .11); gankogui(true, t + .4, .07) },

  cane(i) { if (!ready()) return; const f = hz(PENTA[i % 8] + 12), t = ctx.currentTime; tone(f, t, { g: .2, d: .55 }); tone(f * 3.93, t, { g: .06, d: .12 }); hiss(t, { f: 2600, g: .03, d: .03, a: .001 }) },
  bulb(i) { if (!ready() || ctx.currentTime - lastBulb < .05) return; lastBulb = ctx.currentTime; glass(PENTA[i % 11] + 12, lastBulb, .045) },
  flake(r) { if (!ready()) return; const t = ctx.currentTime; [0, 2, 4].forEach((k, i) => glass(PENTA[k + 5] + 12, t + i * .06, .035)) },
  lucioles(k) { if (!ready() || ctx.currentTime - lastSnow < .09) return; lastSnow = ctx.currentTime; for (let i = 0; i < 3; i++) glass(PENTA[4 + Math.floor(Math.random() * 7)] + 12, lastSnow + i * .07, .014 + .014 * k) },
  main(i) { // une main se pose : la terre cuite résonne, puis la note monte à chaque trou bouché
    if (!ready()) return; const t = ctx.currentTime; tone(hz(50), t, { g: .22, d: .5 }); hiss(t, { f: 900, g: .08, d: .08, a: .002 }); [0, 2, 4].forEach((n, j) => glass(PENTA[Math.min(10, i + n)] + 12, t + .06 + j * .08, .04)) },
  toc() { if (!ready()) return; const t = ctx.currentTime; for (const d of [0, .13]) { tone(190, t + d, { g: .16, d: .12 }); hiss(t + d, { f: 1400, g: .05, d: .05, a: .001 }) } },
  cadeau(i) { // le ruban, le couvercle, puis la voix de chaque surprise
    if (!ready()) return; const t = ctx.currentTime, s = t + .85
    hiss(t, { f: 5200, g: .05, d: .5, a: .12 }); tone(140, t + .5, { g: .14, d: .16 }); [0, 2, 4, 7].forEach((k, j) => glass(PENTA[k + 2] + 12, s - .2 + j * .07, .04))
    if (i === 0) for (const d of [.2, .48]) { tone(415, s + d, { g: .07, d: .2, a: .01 }); tone(523, s + d, { g: .06, d: .2, a: .01 }) }
    else if (i === 1) { hiss(s, { f: 1800, g: .07, d: 1.1, a: .35 }); [60, 64, 67].forEach((m, j) => glass(m + 12, s + .5 + j * .12, .05)) }
    else if (i === 2) for (let j = 0; j < 9; j++) { const a = s + j * .17 + Math.random() * .08, f = 420 + Math.random() * 500, o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * 2.1, a + .09); e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(.05, a + .01); e.gain.exponentialRampToValueAtTime(.0001, a + .14); o.connect(e).connect(sfx); o.start(a); o.stop(a + .2) }
    else if (i === 3) this.balafon(t + .8 + .9)
    else if (i === 4) { for (const [d, g] of [[0, .3], [.34, .2], [.5, .2], [.68, .3]]) { tone(78, s + d, { g, d: .4 }); hiss(s + d, { f: 600, g: .06, d: .06, a: .001 }) } }
    else { [60, 64, 67, 72, 76, 79, 84].forEach((m, j) => bellTone(m, s + j * .13, .06)); hiss(s, { f: 8000, g: .02, d: 2.4, a: .6 }) } },
  balafon(t) { // la mélodie de « Mon beau sapin », lames de bois et calebasses ; la musique s'efface
    const N = [67, 69, 71, 72, 74, 76, 77]; let a = 0
    for (const [k, d] of AIR) { const m = N[k]; frappe(lame('b' + m, hz(m), [[1, 1, 1], [2, .1, .7], [3.93, .4, .28], [9.2, .12, .1]], .75), t + a, .3, (k - 3) * .12); a += d * TEMPS }
    mus.gain.cancelScheduledValues(t); mus.gain.setTargetAtTime(.05 * VOLUME, t - .6, .2); mus.gain.setTargetAtTime(VOLUME, t + a + .3, 1.1) },
  aube() { // les oiseaux se répondent pendant que la lumière monte
    if (!ready()) return; const T = ctx.currentTime; tone(hz(48), T + .5, { g: .1, d: 7, a: 2.5 }); tone(hz(55), T + 2, { g: .07, d: 7, a: 2.5 })
    for (let j = 0; j < 15; j++) { const a = T + 2.5 + j * .95 + Math.random() * .6, f = 2300 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4), loin = .012 + Math.random() * .014
      for (let q = 0; q < n; q++) { const s = a + q * .13, o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(f * (1 + .12 * (q % 2)), s); o.frequency.exponentialRampToValueAtTime(f * (q % 2 ? .8 : 1.28), s + .08); e.gain.setValueAtTime(0, s); e.gain.linearRampToValueAtTime(loin, s + .015); e.gain.exponentialRampToValueAtTime(.0001, s + .1); o.connect(e).connect(sfx); o.start(s); o.stop(s + .12) } } },
  wish() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 26; i++) glass(PENTA[Math.floor(Math.random() * 11)] + 12, t + .25 + i * .1 + Math.random() * .06, .022) },
  sleigh(d = 7) { // grelots du traîneau, qui approchent puis s'éloignent
    if (!ready()) return; const t = ctx.currentTime
    for (let i = 0; i * .19 < d; i++) { const k = Math.sin((i * .19 / d) * 3.14), g = .014 * k * (i % 4 === 0 ? 1.7 : i % 2 ? .7 : 1), a = t + i * .19; hiss(a, { f: 8600, q: 2, g: g * 1.4, d: .12, a: .002 }); grelot(a, g * .5) }
  },
  update(dt, p, w) { // seul le vent suit l'image, quelques fois par seconde
    if (!ready() || ctx.currentTime < windAt) return
    const t = ctx.currentTime; windAt = t + .25
    wind.gain.setTargetAtTime(Math.max(0, w - .55) * .05 * (1 + .5 * Math.sin(t * .37)), t, .4); wind.f.frequency.setTargetAtTime(380 + 160 * Math.sin(t * .23) + 90 * Math.sin(t * .61), t, .3)
  },
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : !muted && ctx.resume() })
