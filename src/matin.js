import * as THREE from 'three'
import { U, clamp, lerp, smooth, damp } from './core.js'
import { AZ } from './world.js'
import { CADEAUX } from './cadeaux.js'

// Le matin de Noël : les cadeaux au pied du sapin, le lever du jour, et les postes d'où regarder le sapin.
export const LIEUX = [
  { id: 'etoile', bouton: 'L’Étoile Rouge', nom: 'La place de l’Étoile Rouge', dit: 'À Cotonou, cette place garde la mémoire des années révolutionnaires du Bénin, dans les années 1970. Du haut de sa colonne, une statue veille sur l’un des grands carrefours de la ville.' },
  { id: 'amazone', bouton: 'L’Amazone', nom: 'L’Amazone de Cotonou', dit: 'Haute de trente mètres et couverte de bronze, elle se dresse à Cotonou depuis juillet 2022. Elle rend hommage aux Agojié, les guerrières du royaume du Danxomè.' },
  { id: 'palais', bouton: 'Les palais d’Abomey', nom: 'Les palais royaux d’Abomey', dit: 'De 1625 à 1900, douze rois se sont succédé à Abomey, et leurs palais se touchent. Sur les murs de terre, des bas-reliefs colorés racontent batailles et légendes.' },
  { id: 'ganvie', bouton: 'Une pirogue à Ganvié', nom: 'Ganvié, sur le lac Nokoué', dit: 'Les Tofinu ont bâti leur ville sur l’eau, à l’abri des razzias. Les maisons tiennent sur pilotis et l’on va chez le voisin en pirogue.' },
  { id: 'zem', bouton: 'Un zémidjan', nom: 'À bord du zémidjan', dit: 'Ce mot fon veut dire à peu près « emmène-moi vite ». C’est le nom des motos-taxis, qui se comptent par dizaines de milliers à Cotonou.' },
]
export const BIO = 'Bio Guéra, prince wasangari, mena la résistance à la conquête coloniale. Il est mort en décembre 1916.'

// l'heure du matin : ce que deviennent la brume, le ciel et la lumière quand le jour est levé
const JOUR = { fog: new THREE.Color(0xcf8a62).multiplyScalar(0.72), d: 0.0029, t: new THREE.Color(0x93a2d2).multiplyScalar(0.72), b: new THREE.Color(0x935c3c).multiplyScalar(0.62), sol: [1.75, 0.98, 0.4], exp: 0.86 }

export function buildMatin({ S, cam, camera, world, cadeaux, parts, audio, wish, reduced, ui }) {
  const lune = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), w = new THREE.Vector3()
  const pose = () => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 54, vx: 0, vy: 0 })
  const cible = pose(), depuis = pose(), vue = pose()
  const E = { poste: null, k: 1, dur: 3, yaw: 0, pitch: 0, yv: 0, jour: 0, jourVise: 0, leve: false, fade: 0, apres: null, dernier: null, ombre: 0, soleil: new THREE.Vector3(0, -1, 0), aspect: 1.7 }

  function poseCadeaux(o) {
    const a = E.aspect, tall = a < 1.05, d = tall ? Math.max(17.5, 6.6 / (0.7 * a)) : Math.max(14.5, 16.2 / (0.577 * a)), r = (tall ? 23.5 : 24) + d
    const h = tall ? 14.5 : 9.4
    o.pos.set(Math.sin(AZ) * r, h, Math.cos(AZ) * r); o.look.set(Math.sin(AZ) * 14, tall ? 1 : 1.7, Math.cos(AZ) * 14); o.fov = tall ? lerp(70, 62, clamp((a - 0.5) / 0.5)) : 60
    o.vx = a > 1.95 ? -0.17 : a > 1.35 ? -0.11 : 0; o.vy = tall ? 0.06 : 0.03 // la place de la carte
  }
  const poser = (id, o, t) => { o.vx = 0; o.vy = 0; if (id === 'cadeaux') poseCadeaux(o); else { o.tall = E.aspect < 1.05; world.vues[id](o, t, reduced.matches); o.vx = E.aspect > 1.35 && id !== 'zem' ? -0.07 : 0; o.vy = E.aspect < 1.05 ? (id === 'zem' ? 0.17 : 0.07) : 0 } }
  const saisir = () => { depuis.pos.copy(vue.pos); depuis.look.copy(vue.look); depuis.fov = vue.fov; depuis.vx = vue.vx; depuis.vy = vue.vy }

  function aller(id) {
    if (E.poste === id || E.apres) return
    const suite = () => {
      if (id === 'cadeaux' && E.poste === null) S.orbitV = 0
      saisir(); E.poste = id; world.poste = id; E.yaw = E.pitch = E.yv = 0; E.k = reduced.matches ? 1 : 0
      const loin = Math.hypot(depuis.pos.x, depuis.pos.z) + depuis.pos.distanceTo(cible.pos)
      E.dur = id === 'cadeaux' || (id === null && Math.hypot(depuis.pos.x, depuis.pos.z) < 60) ? 2.8 : clamp(loin / 45, 3.2, 4.4)
      document.documentElement.classList.toggle('au-poste', id !== null); document.body.dataset.poste = id ?? ''
      ui.poste(id, LIEUX.find((l) => l.id === id), cadeaux.n, cadeaux.n === 6)
    }
    if (id === null) E.dernier = null
    if (reduced.matches) E.apres = suite; else suite()
  }
  const tourner = (dx, dy) => { E.yaw += dx; E.pitch = clamp(E.pitch + dy, -0.75, 0.85); E.yv = 0 }

  function ouvrir(i) {
    if (E.poste !== 'cadeaux') { aller('cadeaux'); return }
    const r = cadeaux.ouvrir(i, S.t)
    if (r === 'dernier') { const n = 5 - cadeaux.n; ui.carte('Celui-ci s’ouvre en dernier', n > 1 ? `Il reste ${n} cadeaux avant lui.` : 'Il reste un cadeau avant lui.'); audio.toc(); return }
    if (!r) return montrer(i)
    audio.cadeau(i); montrer(i); ui.compte(cadeaux.n); ui.ouvert(i)
    parts.burst(cadeaux.items[i].centre, 26, 3.4, { life: 1.3, s: 0.09, g: -2 })
    if (i === 5) E.dernier = S.t
  }
  function montrer(i) {
    const c = CADEAUX[i]
    if (i < 5) return ui.carte(c.nom, `Cadeau ${c.de}. ${c.dit}`)
    const { name, wish: texte } = wish.S
    if (texte) ui.carte(name ? `Le vœu de ${name}` : 'Ton vœu', `« ${texte} »`, true)
    else ui.carte(name ? `Pour ${name}` : 'Un vœu pour toi', '« Que chaque main posée sur la jarre trouve une main dans la sienne. »', true)
  }
  function lever(j) { // 1 : le jour se lève ; 0 : la nuit revient
    E.jourVise = j; if (j) { if (!E.leve) audio.aube(); E.leve = true } ui.heure(j, E.leve)
  }
  const aube = () => { if (E.dernier === null) return; E.dernier = null; lever(1); aller(null) }

  return {
    E, aller, ouvrir, tourner, lever, aube, montrer,
    get libre() { return E.poste === null && E.k >= 1 && !E.apres },
    suivant() { const i = LIEUX.findIndex((l) => l.id === E.poste); aller(LIEUX[(i + 1) % LIEUX.length].id) },
    // on redescend ou on recommence la montée : tout reprend sa place
    ranger() { if (E.poste !== null) aller(null); E.jourVise = 0; ui.heure(0, false); E.leve = false; cadeaux.refermer(); ui.refermes() },
    place(aspect) { E.aspect = aspect; cadeaux.place(aspect); E.ombre = 0 },
    lune,
    // distance de netteté : les cadeaux de près, sinon le sapin ; le reste devient à peine flou
    net(F, k) { const pres = E.poste === 'cadeaux' ? E.k : 0, d = Math.hypot(vue.pos.x, vue.pos.z); F.focus.value = lerp(F.focus.value, lerp(d, 18, smooth(0, 1, pres)), k); F.dof.value = lerp(F.dof.value, lerp(0.42, 0.5, pres), k) },
    // choisit la caméra : la vue finale telle quelle, ou le poste où l'on se tient
    camera(dt, t, base) {
      if (reduced.matches) { if (E.apres) { E.fade = Math.min(1, E.fade + dt * 4); if (E.fade >= 1) { const f = E.apres; E.apres = null; f() } } else E.fade = Math.max(0, E.fade - dt * 3) }
      const chez = E.poste === null
      if (chez && E.k >= 1) { vue.pos.copy(base.pos); vue.look.copy(base.look); vue.fov = base.fov; vue.vx = base.vx; vue.vy = base.vy; U.uLibre.value = 0; return false }
      E.k = Math.min(1, E.k + dt / E.dur)
      const e = E.k * E.k * E.k * (E.k * (E.k * 6 - 15) + 10)
      if (chez) { cible.pos.copy(base.pos); cible.look.copy(base.look); cible.fov = base.fov; cible.vx = base.vx; cible.vy = base.vy } else {
        poser(E.poste, cible, t)
        // regard libre, au doigt, à la souris ou aux flèches
        E.yaw += E.yv * dt; E.yv *= Math.exp(-4 * dt)
        v.copy(cible.look).sub(cible.pos); const L = v.length(), a = Math.atan2(v.x, v.z) + E.yaw, p = clamp(Math.asin(v.y / L) + E.pitch, -1.2, 1.35)
        cible.look.set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)).multiplyScalar(L).add(cible.pos)
      }
      if (E.k >= 1) { vue.pos.copy(cible.pos); vue.look.copy(cible.look) } else { // le vol contourne le sapin au lieu de le traverser
        const r0 = Math.hypot(depuis.pos.x, depuis.pos.z), r1 = Math.hypot(cible.pos.x, cible.pos.z), a0 = Math.atan2(depuis.pos.x, depuis.pos.z), a1 = Math.atan2(cible.pos.x, cible.pos.z)
        const da = ((((a1 - a0 + Math.PI) % 6.28319) + 6.28319) % 6.28319) - Math.PI, a = a0 + da * e, large = Math.abs(da) * 9 * Math.sin(Math.PI * e)
        const r = lerp(r0, r1, e) + large, y = lerp(depuis.pos.y, cible.pos.y, e) + Math.abs(da) * 5 * Math.sin(Math.PI * e)
        vue.pos.set(Math.sin(a) * r, y, Math.cos(a) * r)
        // le regard tourne d'une direction à l'autre
        v.copy(depuis.look).sub(depuis.pos).normalize(); w.copy(cible.look).sub(cible.pos); const L = w.length(); w.normalize()
        const m = Math.sin(Math.PI * clamp(e)); v.lerp(w, e)
        w.set(0, 27, 0).sub(vue.pos).normalize(); v.lerp(w, clamp(m * Math.abs(da) * 0.7)).normalize()
        vue.look.copy(vue.pos).addScaledVector(v, L)
      }
      vue.fov = lerp(depuis.fov, cible.fov, e); vue.vx = lerp(depuis.vx, cible.vx, e); vue.vy = lerp(depuis.vy, cible.vy, e)
      const dehors = (id) => id !== null && id !== 'cadeaux'
      U.uLibre.value = dehors(E.poste) ? Math.max(U.uLibre.value, smooth(0, 0.5, e)) : Math.min(U.uLibre.value, 1 - smooth(0.3, 1, e))
      base.pos.copy(vue.pos); base.look.copy(vue.look); base.fov = vue.fov; base.vx = vue.vx; base.vy = vue.vy
      return true
    },
    // le jour : appelé après le calcul de l'ambiance de nuit
    lumiere(dt, t, k, F) {
      const vise = E.jourVise * (k > 0.6 ? 1 : 0)
      if (E.jour !== vise) { const p = dt / (reduced.matches ? 0.6 : vise ? 15 : 7); E.jour = vise > E.jour ? Math.min(vise, E.jour + p) : Math.max(vise, E.jour - p); if (Math.abs(E.jour - vise) < 1e-4) E.jour = vise; E.ombre = 0 }
      const j = smooth(0, 1, E.jour)
      U.uJour.value = j; U.uBrume.value = 0.62 * smooth(0.1, 0.5, j) * (1 - 0.5 * smooth(0.6, 1, j))
      const el = lerp(-0.12, 0.17, smooth(0.15, 1, j)), az = AZ + Math.PI + (E.aspect > 1.05 ? 0.4 : 0.22)
      E.soleil.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); world.skyU.uSoleil.value.copy(E.soleil)
      const nuit = 1 - smooth(0, 0.3, j)
      if (j > 0.3) { U.uMoonDir.value.copy(E.soleil); const s = smooth(0.32, 1, j) * smooth(-0.02, 0.12, el); U.uMoonC.value.setRGB(JOUR.sol[0] * s, JOUR.sol[1] * s, JOUR.sol[2] * s) } else { U.uMoonDir.value.copy(lune); U.uMoonC.value.multiplyScalar(nuit) }
      if (j <= 0) return
      U.uFogC.value.lerp(JOUR.fog, j); U.uFogD.value = lerp(U.uFogD.value, JOUR.d, j)
      U.uAmbT.value.lerp(JOUR.t, j); U.uAmbB.value.lerp(JOUR.b, j)
      U.uTreeGlow.value *= lerp(1, 0.42, j); U.uStarC.value.multiplyScalar(lerp(1, 0.5, j))
      F.exposure.value *= lerp(1, JOUR.exp, j)
      world.skyU.uAurora.value *= nuit; world.snowU.uAmount.value *= lerp(1, 0.4, j); world.snowU.uLuciole.value *= 1 - j
    },
    // ombres redessinées pendant que le soleil monte, puis laissées telles quelles
    ombres(renderer, scene) { const k = smooth(0.35, 0.8, U.uJour.value); if (E.jour > 0 && E.ombre-- <= 0) { world.ombres(renderer, scene, k); E.ombre = E.jour === E.jourVise ? 1e9 : 3 } else if (E.jour === 0) world.ombres(renderer, scene, 0) },
    suite(dt, t) { if (E.dernier !== null && t - E.dernier > 9) aube() },
  }
}
