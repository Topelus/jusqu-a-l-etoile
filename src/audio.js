// Tout le son est synthétisé ici (Web Audio). Mélodie : « Douce nuit », F. X. Gruber, 1818, domaine public.
// Chaque niveau joue sa phrase ; la mélodie entière n'arrive qu'à la révélation.
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
const C = [48, 55, 60, 64], G = [43, 55, 59, 62], Fa = [41, 53, 57, 60]
const PHRASES = [
  { n: [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3]], ch: [[C, 12]] },
  { n: [[74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3]], ch: [[G, 6], [C, 6]] },
  { n: [[69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3]], ch: [[Fa, 6], [C, 6]] },
  { n: [[69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3]], ch: [[Fa, 6], [C, 6]] },
  { n: [[74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3]], ch: [[G, 6], [C, 6]] },
  { n: [[72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]], ch: [[C, 3], [G, 3], [C, 6]] },
]
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]
const BEAT = 0.74

let ctx = null, master, rev, dry, noise, wind, pad = []
let muted = true, userMuted = false, level = 0, finale = null, nextAt = 0, lastBulb = 0, lastSnow = 0
const pending = []

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4
  master = ctx.createGain(); master.gain.value = 0; master.connect(comp).connect(ctx.destination)
  dry = ctx.createGain(); dry.connect(master)
  // réverbération : une impulsion de bruit qui décroît
  const len = ctx.sampleRate * 3, ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * t); d[i] = lp * (1 - t) ** 3.2 } }
  const conv = ctx.createConvolver(); conv.buffer = ir
  rev = ctx.createGain(); rev.gain.value = 0.9; rev.connect(conv).connect(master)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
  // vent
  const ws = ctx.createBufferSource(); ws.buffer = noise; ws.loop = true
  const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 1.1
  wind = ctx.createGain(); wind.gain.value = 0; wind.f = wf; ws.connect(wf).connect(wind).connect(master); ws.start()
  // nappe
  const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = 620
  const pg = ctx.createGain(); pg.gain.value = 0.05; pf.connect(pg); pg.connect(dry); pg.connect(rev); pad.f = pf; pad.g = pg
  for (let i = 0; i < 4; i++) for (const det of [-5, 5]) { const o = ctx.createOscillator(); o.type = i ? 'sawtooth' : 'triangle'; o.detune.value = det; o.frequency.value = hz(C[i]); const g = ctx.createGain(); g.gain.value = i ? 0.35 : 0.9; o.connect(g).connect(pf); o.start(); pad.push({ o, i }) }
  nextAt = ctx.currentTime + 1.2
}
function tone(f, t, { g = 0.1, d = 1, type = 'sine', a = 0.004, wet = 0.6, pan = 0 } = {}) {
  const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type; o.frequency.value = f
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d)
  let out = e
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); out = p }
  o.connect(e); out.connect(dry); const w = ctx.createGain(); w.gain.value = wet; out.connect(w).connect(rev)
  o.start(t); o.stop(t + d + 0.05)
}
const partials = (f, t, list, g, d, wet, pan) => list.forEach(([r, k, dd]) => f * r < 14000 && tone(f * r, t, { g: g * k, d: d * dd, wet, pan }))
const box = (m, t, g = 0.09) => partials(hz(m + 12), t, [[1, 1, 1], [2, .22, .6], [4.02, .16, .25], [6.9, .05, .12]], g, 2.2, 0.8, (Math.random() - .5) * .5)
const glass = (m, t, g, d = 1.6) => partials(hz(m), t, [[1, 1, 1], [2.76, .42, .55], [5.4, .2, .3], [8.9, .08, .16]], g, d, 0.7, (Math.random() - .5) * .7)
const bellTone = (m, t, g) => partials(hz(m), t, [[.5, .25, 1], [1, 1, 1], [2, .55, .7], [3.01, .3, .5], [4.2, .2, .35], [5.43, .12, .25]], g, 2.6, 0.7)
function hiss(t, { f = 5000, q = .7, g = .1, d = .4, type = 'bandpass', a = .02 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noise; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const e = ctx.createGain()
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + d)
  s.connect(b).connect(e); e.connect(dry); const w = ctx.createGain(); w.gain.value = .5; e.connect(w).connect(rev); s.start(t, Math.random()); s.stop(t + d + .05)
}
const ready = () => ctx && !muted && ctx.state === 'running'

function phrase(i, t, big) {
  const P = PHRASES[i]; let b = 0
  for (const [m, d] of P.n) { box(m, t + b * BEAT, big ? 0.12 : 0.07); if (big) { glass(m, t + b * BEAT, 0.035, 2.4); if (d >= 1.5) box(m - 5 > 59 ? m - 12 : m, t + b * BEAT + .02, .05) } b += d }
  let c = 0
  for (const [ch, d] of P.ch) {
    const at = t + c * BEAT
    pad.forEach(({ o, i: k }) => o.frequency.setTargetAtTime(hz(ch[k]), at, 0.25))
    if (big) for (let k = 0; k < d; k++) tone(hz(ch[1 + (k % 3)] + 12), at + k * BEAT, { g: .035, d: 1.4, type: 'triangle' })
    c += d
  }
  return b * BEAT
}

export const audio = {
  onchange: () => {},
  gesture() { if (userMuted) return; if (!ctx) { try { init() } catch { return } } if (ctx.state !== 'running') ctx.resume(); if (muted) this.set(false); while (pending.length && ctx) pending.shift()() },
  set(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, m ? .08 : .5); this.onchange(m) },
  toggle() { if (muted) { userMuted = false; this.gesture() } else { userMuted = true; this.set(true) } },
  setLevel(l) { level = l },
  wake() { const f = () => { const t = ctx.currentTime + .05; [60, 64, 67, 72, 76, 79].forEach((m, i) => glass(m + 12, t + i * .09, .05, 2)); hiss(t, { f: 7000, g: .02, d: 1.4 }) }; ready() ? f() : pending.push(() => setTimeout(f, 60)) },
  levelUp(l) { if (!ready()) return; const t = ctx.currentTime; [0, 2, 4, 5, 7, 9].forEach((k, i) => glass(PENTA[Math.min(10, k + (l % 3))] + 12, t + .1 + i * .075, .035, 1.8)); hiss(t + .1, { f: 8200, g: .012, d: 1.6, a: .5 }) },
  star() { if (!ctx) return; const t = ctx.currentTime; finale = 0; nextAt = t + 3.2
    tone(hz(36), t + .3, { g: .3, d: 3.5, a: .02 }); hiss(t, { f: 3000, g: .06, d: 3.4, a: .5, type: 'highpass' })
    for (let i = 0; i < 18; i++) glass([60, 64, 67][i % 3] + 12 * Math.floor(i / 3 / 1.5) + 12, t + .35 + i * .07, .045, 3)
    pad.f?.frequency.setTargetAtTime(1500, t + .3, 1.2); pad.g?.gain.setTargetAtTime(.085, t + .3, 1) },
  ball(r, k) { if (!ready()) return; const m = PENTA[Math.max(0, Math.min(8, Math.round((1.5 - r) * 7)))] + 12; glass(m, ctx.currentTime, .05 + .09 * k, 2.2) },
  bell(i) { if (ready()) bellTone([72, 74, 76, 77, 79][i], ctx.currentTime, .16) },
  cane(i) { if (!ready()) return; const f = hz(PENTA[i % 8] + 12), t = ctx.currentTime; tone(f, t, { g: .2, d: .55, wet: .4 }); tone(f * 3.93, t, { g: .06, d: .12 }); hiss(t, { f: 2600, g: .03, d: .03, a: .001 }) },
  bulb(i) { if (!ready() || ctx.currentTime - lastBulb < .05) return; lastBulb = ctx.currentTime; glass(PENTA[i % 11] + 12, lastBulb, .045, 1.1) },
  flake(r) { if (!ready()) return; const t = ctx.currentTime; [0, 2, 4].forEach((k, i) => glass(PENTA[k + 5] + 12, t + i * .06, .035, 1.8)) },
  snow(k) { if (!ready() || ctx.currentTime - lastSnow < .07) return; lastSnow = ctx.currentTime; hiss(lastSnow, { f: 1500 + Math.random() * 900, q: .5, g: .05 + .09 * k, d: .5 }) },
  wish() { if (!ready()) return; const t = ctx.currentTime; for (let i = 0; i < 26; i++) glass(PENTA[Math.floor(Math.random() * 11)] + 12, t + .25 + i * .1 + Math.random() * .06, .022, 1.6) },
  sleigh(d = 7) { // grelots du traîneau, qui approchent puis s'éloignent
    if (!ready()) return; const t = ctx.currentTime
    for (let i = 0; i * .19 < d; i++) { const k = Math.sin((i * .19 / d) * 3.14), g = .014 * k * (i % 4 === 0 ? 1.7 : i % 2 ? .7 : 1), a = t + i * .19; hiss(a, { f: 8600, q: 2, g: g * 1.4, d: .12, a: .002 }); for (const f of [5230, 6110, 7350]) tone(f * (1 + Math.random() * .01), a, { g: g * .5, d: .16, wet: .5 }) }
  },
  update(dt, p, w) {
    if (!ready()) return
    const t = ctx.currentTime
    wind.gain.setTargetAtTime(Math.max(0, w - .55) * .05 * (1 + .5 * Math.sin(t * .37)), t, .4); wind.f.frequency.setTargetAtTime(380 + 160 * Math.sin(t * .23) + 90 * Math.sin(t * .61), t, .3)
    if (t > nextAt - .15) {
      const s = Math.max(t + .05, nextAt)
      if (finale !== null) { nextAt = s + phrase(finale % 6, s, true) + (finale % 6 === 5 ? 3 : 0); finale++ }
      else nextAt = s + phrase(level, s, false) + BEAT * 3
    }
  },
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : !muted && ctx.resume() })
