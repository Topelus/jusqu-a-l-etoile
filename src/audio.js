// Tout le son est synthétisé ici (Web Audio). Mélodie : « Mon beau sapin », air traditionnel allemand, domaine public.
// Elle est jouée en entier et en boucle dès le réveil, au balafon, sur le motif de cloche du gankogui.
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
const C = [48, 55, 60, 64], G = [43, 55, 59, 62], G7 = [43, 53, 59, 62], Dm = [50, 57, 62, 65], Am = [45, 57, 60, 64]
// Mesures à trois temps : [note, départ, durée]. La levée de la phrase suivante se trouve à la fin de la mesure.
const A1 = [[72, 0, .75], [72, .75, .25], [72, 1, 1.5], [74, 2.5, .5]], A2 = [[76, 0, .75], [76, .75, .25], [76, 1, 1.5], [76, 2.5, .5]], A3 = [[74, 0, .5], [76, .5, .5], [77, 1, 1], [71, 2, 1]]
const fin = (levee) => [[74, 0, 1], [72, 1, 1.4], ...(levee ? [[levee, 2.5, .5]] : [])]
const phraseA = (levee) => [[A1, [C, C, C]], [A2, [C, Am, Am]], [A3, [Dm, Dm, G7]], [fin(levee), [G, C, C]]]
const BARS = [
  [[[67, 2.5, .5]], [C, C, G]],
  ...phraseA(67), ...phraseA(79),
  [[[79, 0, .5], [76, .5, .5], [81, 1, 1.5], [79, 2.5, .5]], [C, C, C]],
  [[[79, 0, .75], [77, .75, .25], [77, 1, 1.5], [77, 2.5, .5]], [Dm, Dm, Dm]],
  [[[77, 0, .5], [74, .5, .5], [79, 1, 1.5], [77, 2.5, .5]], [G7, G7, G7]],
  [[[77, 0, .75], [76, .75, .25], [76, 1, 1.5], [67, 2.5, .5]], [C, C, C]],
  ...phraseA(0),
  // ritournelle avant la reprise
  [[[76, 0, .5], [79, 1, .5], [76, 2, .5], [74, 2.5, .5]], [C, C, C]], [[[72, .5, .5], [74, 1.5, .5], [76, 2.5, .5]], [Am, Am, Am]], [[[74, 0, .5], [77, 1, .5], [74, 2, .5], [71, 2.5, .5]], [Dm, Dm, G7]], [[[72, 0, 1.2], [67, 2.5, .5]], [C, C, C]],
]
// Motif de cloche ouest-africain : douze croches sur deux mesures
const GAN = [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1]
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]
const BEAT = 0.6

let ctx = null, master, rev, dry, noise, wind, pad = []
let muted = true, userMuted = false, grand = false, bar = 0, tour = 0, mus = null, musR = null, bus = null, nextAt = 0, lastBulb = 0, lastSnow = 0
const pending = []

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4
  master = ctx.createGain(); master.gain.value = 0; master.connect(comp).connect(ctx.destination)
  dry = ctx.createGain(); dry.connect(master); mus = ctx.createGain(); mus.connect(dry); musR = ctx.createGain()
  // réverbération : une impulsion de bruit qui décroît
  const len = ctx.sampleRate * 3, ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * t); d[i] = lp * (1 - t) ** 3.2 } }
  const conv = ctx.createConvolver(); conv.buffer = ir
  rev = ctx.createGain(); rev.gain.value = 0.9; rev.connect(conv).connect(master); musR.connect(rev)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  // vent
  const ws = ctx.createBufferSource(); ws.buffer = noise; ws.loop = true
  const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 1.1
  wind = ctx.createGain(); wind.gain.value = 0; wind.f = wf; ws.connect(wf).connect(wind).connect(master); ws.start()
  // nappe
  const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 620
  const pg = ctx.createGain(); pg.gain.value = 0.05; pf.connect(pg); pg.connect(mus); pg.connect(musR); pad.f = pf; pad.g = pg
  for (let i = 0; i < 4; i++) for (const det of [-5, 5]) { const o = ctx.createOscillator(); o.type = i ? 'sawtooth' : 'triangle'; o.detune.value = det; o.frequency.value = hz(C[i]); const g = ctx.createGain(); g.gain.value = i ? 0.35 : 0.9; o.connect(g).connect(pf); o.start(); pad.push({ o, i }) }
  nextAt = ctx.currentTime + .9
}
function tone(f, t, { g = 0.1, d = 1, type = 'sine', a = 0.004, wet = 0.6, pan = 0 } = {}) {
  const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type; o.frequency.value = f
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d)
  let out = e
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); out = p }
  o.connect(e); out.connect(bus ? mus : dry); const w = ctx.createGain(); w.gain.value = wet; out.connect(w).connect(bus ? musR : rev)
  o.start(t); o.stop(t + d + 0.05)
}
const partials = (f, t, list, g, d, wet, pan) => list.forEach(([r, k, dd]) => f * r < 14000 && tone(f * r, t, { g: g * k, d: d * dd, wet, pan }))
const box = (m, t, g = 0.09) => partials(hz(m + 12), t, [[1, 1, 1], [2, .22, .6], [4.02, .16, .25], [6.9, .05, .12]], g, 2.2, 0.8, (Math.random() - .5) * .5)
const glass = (m, t, g, d = 1.6) => partials(hz(m), t, [[1, 1, 1], [2.76, .42, .55], [5.4, .2, .3], [8.9, .08, .16]], g, d, 0.7, (Math.random() - .5) * .7)
const bellTone = (m, t, g) => partials(hz(m), t, [[.5, .25, 1], [1, 1, 1], [2, .55, .7], [3.01, .3, .5], [4.2, .2, .35], [5.43, .12, .25]], g, 2.6, 0.7)
function hiss(t, { f = 5000, q = .7, g = .1, d = .4, type = 'bandpass', a = .02 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noise; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const e = ctx.createGain()
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + d)
  s.connect(b).connect(e); e.connect(bus ? mus : dry); const w = ctx.createGain(); w.gain.value = .5; e.connect(w).connect(bus ? musR : rev); s.start(t, Math.random()); s.stop(t + d + .05)
}
const ready = () => ctx && !muted && ctx.state === 'running'

// balafon : lame de bois, avec le léger grésillement des calebasses
const balafon = (m, t, g, d = .9) => { const f = hz(m), pan = (m - 72) * .035; partials(f, t, [[1, 1, 1], [3.93, .3, .22], [9.4, .07, .08]], g, d, .45, pan); tone(f * 2, t, { g: g * .1, d: d * .4, type: 'sawtooth', wet: .3, pan }); hiss(t, { f: 2400, q: 1, g: g * .16, d: .03, a: .001 }) }
const corde = (m, t, g) => partials(hz(m), t, [[1, 1, 1], [2, .5, .6], [3, .22, .4], [4, .1, .25]], g, 1.3, .6, m % 2 ? .3 : -.3)
const gankogui = (haut, t, g) => partials(haut ? 1046 : 784, t, [[1, 1, 1], [1.51, .5, .6], [2.67, .3, .4], [4.1, .14, .2]], g, .4, .35, -.25)
const kpanou = (t, g) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + .14); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0001, t + .34); o.connect(e).connect(mus); o.start(t); o.stop(t + .4) }

function measure(i, t) {
  const [notes, ch] = BARS[i], k = grand ? 1.35 : 1, verse = grand ? 2 : tour % 3
  bus = mus
  for (const [m, b, d] of notes) {
    const at = t + b * BEAT + Math.random() * .006
    balafon(m, at, .115 * k, .7 + d * .5)
    if (verse > 0 && d >= .5) balafon(m - ({ 0: 8, 5: 8, 7: 12 }[m % 12] ?? 9), at + .01, .045 * k) // seconde voix, à la sixte
    if (verse > 1) box(m, at, .035 * k)
  }
  ch.forEach((c, b) => {
    const at = t + b * BEAT
    if (!b || c !== ch[b - 1]) { pad.forEach(({ o, i: n }) => o.frequency.setTargetAtTime(hz(c[n]), at, .12)); tone(hz(c[0] < 45 ? c[0] : c[0] - 12), at, { g: .1 * k, d: 1.3, type: 'triangle', wet: .2 }) }
    corde(c[b ? 2 : 1], at, .03 * k); corde(c[3], at + BEAT / 2, .026 * k)
  })
  for (let e = 0; e < 6; e++) {
    const at = t + e * BEAT / 2, n = e + (i % 2 ? 0 : 6)
    if (GAN[n]) gankogui(n === 0, at, .017 * k)
    hiss(at, { f: 6400, q: 1.2, g: (e % 2 ? .006 : .011) * k, d: .06, a: .008 }) // hochet
  }
  kpanou(t, .16 * k); if (i % 2) kpanou(t + 2 * BEAT, .1 * k); else kpanou(t + 1.5 * BEAT, .08 * k)
  bus = null
  return 3 * BEAT
}

export const audio = {
  BARS, BEAT,
  onchange: () => {},
  gesture() { if (userMuted) return; if (!ctx) { try { init() } catch { return } } if (ctx.state !== 'running') ctx.resume(); if (muted) this.set(false); while (pending.length && ctx) pending.shift()() },
  set(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, m ? .08 : .5); this.onchange(m) },
  toggle() { if (muted) { userMuted = false; this.gesture() } else { userMuted = true; this.set(true) } },
  wake() { const f = () => { const t = ctx.currentTime + .05; [60, 64, 67, 72, 76, 79].forEach((m, i) => glass(m + 12, t + i * .09, .05, 2)); hiss(t, { f: 7000, g: .02, d: 1.4 }) }; ready() ? f() : pending.push(() => setTimeout(f, 60)) },
  levelUp(l) { if (!ready()) return; const t = ctx.currentTime; [0, 2, 4, 5, 7, 9].forEach((k, i) => glass(PENTA[Math.min(10, k + (l % 3))] + 12, t + .1 + i * .075, .035, 1.8)); hiss(t + .1, { f: 8200, g: .012, d: 1.6, a: .5 }) },
  star() { if (!ctx) return; const t = ctx.currentTime; grand = true // la mélodie continue, avec plus d'ampleur
    tone(hz(36), t + .3, { g: .3, d: 3.5, a: .02 }); hiss(t, { f: 3000, g: .06, d: 3.4, a: .5, type: 'highpass' })
    for (let i = 0; i < 18; i++) glass([60, 64, 67][i % 3] + 12 * Math.floor(i / 3 / 1.5) + 12, t + .35 + i * .07, .045, 3)
    pad.f?.frequency.setTargetAtTime(1500, t + .3, 1.2); pad.g?.gain.setTargetAtTime(.085, t + .3, 1) },
  ball(r, k) { if (!ready()) return; const m = PENTA[Math.max(0, Math.min(8, Math.round((1.5 - r) * 7)))] + 12; glass(m, ctx.currentTime, .05 + .09 * k, 2.2) },
  bell(i) { if (!ready()) return; const t = ctx.currentTime; bellTone([72, 74, 76, 77, 79][i], t, .16)
    for (const n of [mus, musR]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(.22, t, .12); n.gain.setTargetAtTime(1, t + 2.6, .9) } }, // la musique s'efface pendant qu'on joue
  gong(i) { if (!ready()) return; const t = ctx.currentTime; gankogui(false, t, .13); gankogui(true, t + .2, .11); gankogui(true, t + .4, .07) },

  cane(i) { if (!ready()) return; const f = hz(PENTA[i % 8] + 12), t = ctx.currentTime; tone(f, t, { g: .2, d: .55, wet: .4 }); tone(f * 3.93, t, { g: .06, d: .12 }); hiss(t, { f: 2600, g: .03, d: .03, a: .001 }) },
  bulb(i) { if (!ready() || ctx.currentTime - lastBulb < .05) return; lastBulb = ctx.currentTime; glass(PENTA[i % 11] + 12, lastBulb, .045, 1.1) },
  flake(r) { if (!ready()) return; const t = ctx.currentTime; [0, 2, 4].forEach((k, i) => glass(PENTA[k + 5] + 12, t + i * .06, .035, 1.8)) },
  lucioles(k) { if (!ready() || ctx.currentTime - lastSnow < .09) return; lastSnow = ctx.currentTime; for (let i = 0; i < 3; i++) glass(PENTA[4 + Math.floor(Math.random() * 7)] + 12, lastSnow + i * .07, .014 + .014 * k, 1.2) },
  main(i) { // une main se pose : la terre cuite résonne, puis la note monte à chaque trou bouché
    if (!ready()) return; const t = ctx.currentTime; tone(hz(50), t, { g: .22, d: .5, wet: .4 }); hiss(t, { f: 900, g: .08, d: .08, a: .002 }); [0, 2, 4].forEach((n, j) => glass(PENTA[Math.min(10, i + n)] + 12, t + .06 + j * .08, .04, 1.8)) },
  wish() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 26; i++) glass(PENTA[Math.floor(Math.random() * 11)] + 12, t + .25 + i * .1 + Math.random() * .06, .022, 1.6) },
  sleigh(d = 7) { // grelots du traîneau, qui approchent puis s'éloignent
    if (!ready()) return; const t = ctx.currentTime
    for (let i = 0; i * .19 < d; i++) { const k = Math.sin((i * .19 / d) * 3.14), g = .014 * k * (i % 4 === 0 ? 1.7 : i % 2 ? .7 : 1), a = t + i * .19; hiss(a, { f: 8600, q: 2, g: g * 1.4, d: .12, a: .002 }); for (const f of [5230, 6110, 7350]) tone(f * (1 + Math.random() * .01), a, { g: g * .5, d: .16, wet: .5 }) }
  },
  update(dt, p, w) {
    if (!ready()) return
    const t = ctx.currentTime
    wind.gain.setTargetAtTime(Math.max(0, w - .55) * .05 * (1 + .5 * Math.sin(t * .37)), t, .4); wind.f.frequency.setTargetAtTime(380 + 160 * Math.sin(t * .23) + 90 * Math.sin(t * .61), t, .3)
    if (nextAt < t - .3) nextAt = t + .1 // retour d'onglet ou de coupure
    while (nextAt < t + .35) { nextAt += measure(bar, nextAt); if (++bar === BARS.length) { bar = 1; tour++ } }
  },
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : !muted && ctx.resume() })
