// Fabrique la musique du site : « Mon beau sapin », air traditionnel allemand, domaine public, entièrement synthétisé.
// Elle est calculée une fois pour toutes ici, pas dans le navigateur du visiteur : un rendu 3D chargé ne peut plus la couper.
// Pour la refaire : npm run dev, ouvrir /outils/musique.html, puis convertir les deux fichiers .wav en .mp3 dans src/son/.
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
const BEAT = 0.6, MESURE = 3 * BEAT
let ctx, mus, musR, noise, pad = [], graine = 1
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647

function tone(f, t, { g = 0.1, d = 1, type = 'sine', a = 0.004, wet = 0.6, pan = 0 } = {}) {
  const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type; o.frequency.value = f
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + d)
  let out = e
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); out = p }
  o.connect(e); out.connect(mus); const w = ctx.createGain(); w.gain.value = wet; out.connect(w).connect(musR)
  o.start(t); o.stop(t + d + 0.05)
}
const partials = (f, t, list, g, d, wet, pan) => list.forEach(([r, k, dd]) => f * r < 14000 && tone(f * r, t, { g: g * k, d: d * dd, wet, pan }))
const box = (m, t, g = 0.09) => partials(hz(m + 12), t, [[1, 1, 1], [2, .22, .6], [4.02, .16, .25], [6.9, .05, .12]], g, 2.2, 0.8, (hasard() - .5) * .5)
function hiss(t, { f = 5000, q = .7, g = .1, d = .4, type = 'bandpass', a = .02 } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noise; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const e = ctx.createGain()
  e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + d)
  s.connect(b).connect(e); e.connect(mus); const w = ctx.createGain(); w.gain.value = .5; e.connect(w).connect(musR); s.start(t, hasard()); s.stop(t + d + .05)
}
// balafon : lame de bois, avec le léger grésillement des calebasses
const balafon = (m, t, g, d = .9) => { const f = hz(m), pan = (m - 72) * .035; partials(f, t, [[1, 1, 1], [3.93, .3, .22], [9.4, .07, .08]], g, d, .45, pan); tone(f * 2, t, { g: g * .1, d: d * .4, type: 'sawtooth', wet: .3, pan }); hiss(t, { f: 2400, q: 1, g: g * .16, d: .03, a: .001 }) }
const corde = (m, t, g) => partials(hz(m), t, [[1, 1, 1], [2, .5, .6], [3, .22, .4], [4, .1, .25]], g, 1.3, .6, m % 2 ? .3 : -.3)
const gankogui = (haut, t, g) => partials(haut ? 1046 : 784, t, [[1, 1, 1], [1.51, .5, .6], [2.67, .3, .4], [4.1, .14, .2]], g, .4, .35, -.25)
const kpanou = (t, g) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + .14); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0001, t + .34); o.connect(e).connect(mus); o.start(t); o.stop(t + .4) }

function mesure(i, t, verse, grand) {
  const [notes, ch] = BARS[i], k = grand ? 1.35 : 1
  for (const [m, b, d] of notes) {
    const at = t + b * BEAT + hasard() * .006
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
}


function preparer(duree, grand) {
  ctx = new OfflineAudioContext(2, Math.ceil(duree * 32000), 32000); graine = 7
  mus = ctx.createGain(); mus.connect(ctx.destination); musR = ctx.createGain()
  const len = ctx.sampleRate * 3, ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (hasard() * 2 - 1 - lp) * (0.75 - 0.6 * t); d[i] = lp * (1 - t) ** 3.2 } }
  const conv = ctx.createConvolver(); conv.buffer = ir
  const rev = ctx.createGain(); rev.gain.value = 0.9; musR.connect(rev).connect(conv).connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = hasard() * 2 - 1
  const pf = ctx.createBiquadFilter(); pf.type = 'lowpass'; pf.frequency.value = grand ? 1500 : 620
  const pg = ctx.createGain(); pg.gain.value = grand ? 0.085 : 0.05; pf.connect(pg); pg.connect(mus); pg.connect(musR); pad = []
  for (let i = 0; i < 4; i++) for (const det of [-5, 5]) { const o = ctx.createOscillator(); o.type = i ? 'sawtooth' : 'triangle'; o.detune.value = det; o.frequency.value = hz(C[i]); const g = ctx.createGain(); g.gain.value = i ? 0.35 : 0.9; o.connect(g).connect(pf); o.start(); pad.push({ o, i }) }
}
const N = BARS.length - 1 // la mesure 0 est la levée ; la boucle va de 1 à N
// chaque passage repart de la même graine : le raccord de la boucle tombe sur deux moments identiques
const passage = (t, verse, grand) => { for (let i = 1; i <= N; i++) prevoir(t + (i - 1) * MESURE, () => { if (i === 1) graine = 1234 + verse; mesure(i, t + (i - 1) * MESURE, verse, grand) }) }
// les notes sont créées au fil du rendu : tout prévoir d'un coup le rendrait interminable
const prevoir = (t, f) => { if (t < 0.3) f(); else if (t < ctx.length / ctx.sampleRate) ctx.suspend(t - 0.15).then(() => { f(); ctx.resume() }) }

// la nappe ne retombe jamais sur la même phase : juste avant la reprise, on fond la fin de la boucle dans ce qui précède son début
function raccorder(son, a, b) {
  const sr = son.sampleRate, i0 = Math.round(a * sr), i1 = Math.round(b * sr), m = Math.round(0.18 * sr)
  for (let c = 0; c < 2; c++) {
    const d = son.getChannelData(c)
    for (let i = 0; i < m; i++) { const k = i / m; d[i1 - m + i] = d[i1 - m + i] * (1 - k) + d[i0 - m + i] * k }
    for (let i = i1; i < d.length; i++) d[i] = d[i0 + i - i1]
  }
  return son
}
export async function montee() { // levée, couplet simple, couplet à deux voix, puis deux mesures de raccord
  const T = N * MESURE; preparer(MESURE + 2 * T + 5, false)
  mesure(0, 0.02, 0, false); passage(0.02 + MESURE, 0, false); passage(0.02 + MESURE + T, 1, false); passage(0.02 + MESURE + 2 * T, 0, false)
  return { son: raccorder(await ctx.startRendering(), 5.42, 5.42 + 2 * T), debut: 0, duree: MESURE + 2 * T + 4 }
}
export async function finale() { // la même, plus ample ; on garde le second passage, quand la résonance est installée
  const T = N * MESURE; preparer(2 * T + 3, true)
  passage(0.02, 2, true); passage(0.02 + T, 2, true); passage(0.02 + 2 * T, 2, true)
  return { son: raccorder(await ctx.startRendering(), T + 0.02, 2 * T + 0.02), debut: T + 0.02 - 0.2, duree: T + 0.6 }
}
export const infos = { N, MESURE }
export function wav({ son, debut, duree }, gain) {
  const sr = son.sampleRate, a = Math.round(debut * sr), n = Math.round(duree * sr), v = new DataView(new ArrayBuffer(44 + n * 4)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true)
  let max = 0
  for (let c = 0; c < 2; c++) { const d = son.getChannelData(c); for (let i = 0; i < n; i++) { const x = d[a + i] * gain; max = Math.max(max, Math.abs(x)); v.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, x)) * 32767, true) } }
  return { octets: new Uint8Array(v.buffer), max }
}
