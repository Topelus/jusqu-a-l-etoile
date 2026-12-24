import { TEXTS, FINAL_TEXT } from './messages.js'
import { LIEUX } from './matin.js'
import { CADEAUX } from './cadeaux.js'

export const LEVELS = ['Les racines', 'Les grosses boules', 'Les guirlandes', 'Clochettes et gankogui', 'La cime', 'L’étoile']
const touch = matchMedia('(pointer: coarse)').matches
const HINTS = [
  touch ? 'Glisse le doigt pour monter' : 'Fais défiler pour monter',
  'Pousse les boules, elles tintent',
  touch ? 'Frôle les ampoules pour les allumer' : 'Passe sur les ampoules pour les allumer',
  'Joue un air : suis la clochette qui brille',
  touch ? 'Frôle les branches, des lucioles s’y cachent' : 'Passe la souris sur les branches, des lucioles s’y cachent',
  '',
]
HINTS.fin = touch ? 'Glisse pour tourner autour du sapin' : 'Tourne autour du sapin'
const $ = (s) => document.querySelector(s)

export function buildUI(on) {
  const body = document.body, hint = $('#hint'), live = $('#live'), list = $('#levels')
  const finished = new Set()
  LEVELS.forEach((n, i) => {
    const li = document.createElement('li')
    li.innerHTML = `<button type="button" aria-label="Niveau ${i + 1} : ${n}"><span class="lab">${n}</span><i></i></button>`
    li.firstChild.addEventListener('click', () => on.goLevel(i))
    list.append(li)
  })
  const items = [...list.children]
  $('#wake').addEventListener('click', on.wake)
  $('#summit').addEventListener('click', on.summit)
  $('#auto').addEventListener('click', on.auto)
  $('#sound').addEventListener('click', on.sound)
  $('#down').addEventListener('click', on.down)
  const poser = $('#poser'), main = poser.querySelector('button')
  main.addEventListener('click', on.main)
  // le vœu confié à la petite lumière
  const wd = $('#wish')
  for (const id of ['#wish-open', '#wish-late']) $(id).addEventListener('click', () => wd.showModal())
  $('#wish-close').addEventListener('click', () => wd.close())
  $('#wish-form').addEventListener('submit', (e) => {
    e.preventDefault()
    const f = new FormData(e.target), v = (k) => String(f.get(k)).replace(/\s+/g, ' ').trim()
    if (!v('prenom') && !v('voeu')) { $('#wish-out').textContent = 'Écris au moins ton prénom ou ton vœu.'; return }
    $('#wish-out').textContent = ''; wd.close(); on.wish(v('prenom'), v('voeu'))
    said = [v('prenom'), v('voeu')].filter(Boolean).join(' : ')
    if (isFinal) live.textContent = `Dans le ciel, ton vœu s’écrit en étoiles. ${said}`
    $('#wish-late .l').textContent = 'Changer mon vœu'
  })
  const direPhoto = (m) => { $('#photo .l').textContent = m; live.textContent = m; if (innerWidth <= 720) $('#photo .c').textContent = m === 'Photo enregistrée' ? 'Enregistrée' : 'Échec'; setTimeout(() => { $('#photo .l').textContent = 'Garder une photo'; $('#photo .c').textContent = 'Photo' }, 3200) }
  $('#photo').addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true
    try { const m = await on.photo(); if (m) { direPhoto(m) } } catch (err) { console.error(err); direPhoto('La photo a échoué') }
    b.disabled = false
  })
  // le matin : cadeaux, postes d'observation, jour et nuit
  const lieux = $('#lieux'), poste = $('#poste'), boites = $('#boites'), titre = $('#carte h3'), texte = $('#carte p')
  $('#ouvrir').addEventListener('click', () => on.aller('cadeaux'))
  $('#promener').addEventListener('click', () => lieux.showModal())
  $('#lieux-close').addEventListener('click', () => lieux.close())
  $('#retour').addEventListener('click', on.retour); $('#suivant').addEventListener('click', on.suivant)
  $('#heure').addEventListener('click', on.heure)
  for (const l of LIEUX) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = l.bouton; b.addEventListener('click', () => { lieux.close(); on.aller(l.id) }); lieux.querySelector('.liste').append(b) }
  const cases = CADEAUX.map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `${i === 5 ? 'Le cadeau de la jarre, à ouvrir en dernier' : `Cadeau ${c.de}`}, fermé`); b.addEventListener('click', () => on.ouvrir(i)); boites.append(b); return b })
  let cur = -1, st = -1, hintKey = '', toastUntil = 0, isFinal = false, attend = false, lvlAt = 0, finAt = 0, said = '', origine = null

  // offrir la montée : un lien avec deux prénoms sur l'étiquette du premier cadeau
  const dlg = $('#offer'), out = $('#offer-out')
  $('#offer-open').addEventListener('click', () => { out.textContent = ''; dlg.showModal() })
  $('#offer-close').addEventListener('click', () => dlg.close())
  $('#offer-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(e.target), url = new URL(location.pathname, location.origin)
    for (const k of ['pour', 'de']) { const v = String(f.get(k)).trim(); if (v) url.searchParams.set(k, v) }
    const data = { title: 'Jusqu’à l’étoile', text: 'Je t’offre un sapin de Noël à gravir.', url: url.href }
    if (navigator.share && touch) { try { await navigator.share(data); dlg.close(); return } catch (err) { if (err.name === 'AbortError') return } }
    try { await navigator.clipboard.writeText(url.href); out.textContent = 'Lien copié. Tu n’as plus qu’à l’envoyer.' } catch { out.textContent = url.href }
  })

  // donne le focus dès que le bouton est affiché : il peut arriver après un fondu
  let vise = 0
  const viser = (cible, si, n = 0, moi = ++vise) => setTimeout(() => {
    if (moi !== vise || !si() || document.querySelector('dialog[open]')) return
    const b = cible(); b.focus({ preventScroll: true }); if (document.activeElement !== b && n < 12) viser(cible, si, n + 1, moi)
  }, 150)

  return {
    awake() { body.classList.add('awake') },
    lit(i) { items[i].classList.add('lit') },
    done(i) { finished.add(i) },
    carte(h, p, voeu = false) { titre.textContent = h; texte.textContent = p; poste.classList.toggle('voeu', voeu) },
    compte(n) {
      $('#compte').textContent = n ? `${n} sur 6` : ''
      $('#ouvrir .l').textContent = n === 6 ? 'Revoir les cadeaux' : n ? `Ouvrir les cadeaux (${n} sur 6)` : 'Ouvrir les cadeaux'
      $('#ouvrir .c').textContent = n === 6 ? 'Revoir les cadeaux' : n ? `Cadeaux, ${n} sur 6` : 'Ouvrir les cadeaux'
      if (n === 6) { $('#suivant').textContent = 'Lever le jour'; $('#suivant').hidden = false }
    },
    ouvert(i) { cases[i].classList.add('ouvert'); cases[i].setAttribute('aria-label', `Cadeau ${CADEAUX[i].de}, ouvert : ${CADEAUX[i].nom}`) },
    refermes() { cases.forEach((b, i) => { b.classList.remove('ouvert') }); this.compte(0) },
    boite(i, x, y, r) { cases[i].style.transform = `translate(${(x - r).toFixed(1)}px,${(y - r).toFixed(1)}px)`; cases[i].style.width = cases[i].style.height = `${(r * 2).toFixed(1)}px` },
    poste(id, l, n = 0, aube = false) {
      const avant = body.classList.contains('en-poste'), c = id === 'cadeaux'
      body.classList.toggle('en-poste', id !== null); poste.inert = id === null; boites.inert = !c; toastUntil = 0; hint.classList.remove('on')
      if (id === null) { $('#end').inert = !isFinal; if (avant) viser(() => origine ?? $('#ouvrir'), () => !body.classList.contains('en-poste') && isFinal); return } // une fois les boutons revenus
      if (!avant) origine = document.activeElement?.closest?.('#end') ? document.activeElement : $('#promener')
      $('#end').inert = true
      const s = $('#suivant'); s.hidden = c && !aube; s.textContent = c ? 'Lever le jour' : 'Lieu suivant'
      if (l) this.carte(l.nom, l.dit)
      else if (n === 0) this.carte('Six cadeaux t’attendent', `Ils viennent de ceux que tu as croisés dans le sapin. ${touch ? 'Touche' : 'Clique sur'} un cadeau pour l’ouvrir.`)
      else this.carte('Les cadeaux du matin', n < 6 ? `${touch ? 'Touche' : 'Clique sur'} un cadeau pour l’ouvrir.` : `${touch ? 'Touche' : 'Clique sur'} un cadeau pour le revoir.`)
      viser(() => (c ? cases[0] : $('#retour')), () => body.classList.contains('en-poste'))
    },
    heure(j, leve) { const b = $('#heure'); b.hidden = !leve; b.textContent = j ? 'Revenir à la nuit' : 'Revoir le jour'; if (j) live.textContent = 'Le jour se lève sur le Bénin.' },
    matin(v) { body.classList.toggle('jour', v); $('#end p').textContent = v ? 'Le jour se lève sur le Bénin.' : 'Ce sapin, nous l’avons allumé ensemble.' },
    toast(m) { hint.textContent = m; hint.classList.add('on'); toastUntil = performance.now() + 4800; hintKey = 'toast' },
    setAuto(v) { const b = $('#auto'); b.setAttribute('aria-pressed', v); b.querySelector('span').textContent = v ? 'Pause' : 'Monter tout seul' },
    setSound(m) { const b = $('#sound'); b.dataset.on = !m; b.setAttribute('aria-pressed', !m); b.setAttribute('aria-label', m ? 'Activer le son' : 'Couper le son') },
    update(s) {
      list.style.setProperty('--p', Math.min(1, s.p / 0.86).toFixed(4))
      if (s.lvl !== cur) { cur = s.lvl; lvlAt = s.t; items.forEach((li, i) => { li.classList.toggle('cur', i === cur); li.firstChild.toggleAttribute('aria-current', i === cur) }) }
      if (s.station !== st) { st = s.station; if (st >= 0) live.textContent = `Message du niveau ${st + 1} : ${TEXTS[st]}` }
      const att = s.attente !== null
      if (att !== attend) {
        attend = att; body.classList.toggle('attente', att); poser.inert = !att
        if (att) { live.textContent = 'Il reste un trou dans la jarre. C’est le tien : appuie sur « Pose ta main ».'; setTimeout(() => { if (attend && !document.querySelector('dialog[open]')) main.focus({ preventScroll: true }) }, 120) } // une fois le bouton visible
      }
      if (att) main.style.setProperty('--k', s.attente.toFixed(3))
      const fin = s.r > 0.93
      if (fin !== isFinal) { isFinal = fin; finAt = s.t; body.classList.toggle('final', fin); $('#end').inert = !fin || body.classList.contains('en-poste'); if (fin) live.textContent = `Joyeux Noël. ${FINAL_TEXT}${said ? ` Dans le ciel, ton vœu s’écrit en étoiles. ${said}` : ''}` }
      if (s.r > 0.02 && !body.classList.contains('revealing')) { toastUntil = 0; hintKey = ''; hint.classList.remove('on') }
      body.classList.toggle('revealing', s.r > 0.02)
      if (performance.now() < toastUntil) return
      let key = ''
      if (s.awake && !finished.has(s.lvl) && s.r < 0.02) { if (s.lvl === 0) key = s.p < 0.03 ? '0' : ''; else if (s.lvl === 5) key = ''; else key = String(s.lvl) }
      if (isFinal && !s.poste && !finished.has('fin') && s.t - finAt > 2.5 && s.t - finAt < 14) key = 'fin'
      if (key !== hintKey) { hintKey = key; if (key) hint.textContent = HINTS[key]; hint.classList.toggle('on', !!key) }
    },
  }
}
