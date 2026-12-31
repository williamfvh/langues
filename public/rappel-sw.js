/* Notifications. Lit les données de l'app sur l'appareil et écrit le message. */
const LANGUE = { en: "d'anglais", es: "d'espagnol" }
const p2 = (n) => String(n).padStart(2, '0')
const jourDe = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`

/** etat : { maintenant, creneaux, seances, dues:{en,es}, test:{jour,heure}, testFait } */
function ecrireMessage(e) {
  const d = new Date(e.maintenant), auj = jourDe(d), n = (d.getDay() + 6) % 7
  const vraies = e.seances.filter((s) => s.type !== 'cartes' && s.minutes > 0)
  const faite = (l, j) => vraies.some((s) => s.langue === l && s.jour === j)
  const hhmm = `${p2(d.getHours())}:${p2(d.getMinutes())}`
  const session = (l) => (l === 'es' ? '#/espagnol/seance' : '#/anglais/seance')
  const prevues = ['en', 'es'].filter((l) => e.creneaux[l].jours.includes(n) && !faite(l, auj))
  const derniere = vraies.map((s) => s.jour).sort().pop()
  const absence = derniere ? Math.round((new Date(`${auj}T12:00`) - new Date(`${derniere}T12:00`)) / 864e5) : 0

  const enRetard = prevues.find((l) => hhmm >= heurePlus(e.creneaux[l].heure, 90))
  if (enRetard) return { title: `Ta séance ${LANGUE[enRetard]} n'est pas faite`, body: absence > 2 ? `${absence} jours sans séance. Fais-en 10 minutes, même pas toute la séance.` : 'Il te reste la soirée. 10 minutes valent mieux que rien.', lien: session(enRetard) }
  if (e.test.jour === n && !e.testFait && hhmm >= heurePlus(e.test.heure, -15)) return { title: 'Contrôle de la semaine', body: '16 questions, 8 minutes. Tu verras ce qui tient et ce qui est à revoir.', lien: '#/controle' }
  if (prevues.length) {
    const l = prevues.sort((a, b) => e.creneaux[a].heure.localeCompare(e.creneaux[b].heure))[0]
    return { title: `C'est l'heure : séance ${LANGUE[l]}`, body: absence > 4 ? `${absence} jours sans séance. On reprend aujourd'hui, tout est prêt.` : e.dues[l] ? `Commence par ${Math.min(12, e.dues[l])} cartes, puis la séance. Tout est prêt.` : 'Tout est prêt, il n’y a qu’à appuyer sur Commencer.', lien: '#/' }
  }
  const hier = jourDe(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1))
  const ratee = (!e.depuis || e.depuis <= hier) && ['en', 'es'].find((l) => e.creneaux[l].jours.includes((n + 6) % 7) && !faite(l, hier) && !faite(l, auj))
  if (ratee) return { title: `Hier, pas de séance ${LANGUE[ratee]}`, body: 'Rattrape-la aujourd’hui : elle t’attend.', lien: session(ratee) }
  const l = e.dues.es >= e.dues.en ? 'es' : 'en', c = e.dues[l]
  if (c) return { title: `${c} ${c > 1 ? 'cartes' : 'carte'} ${LANGUE[l]} à revoir`, body: `${Math.max(1, Math.round(Math.min(12, c) / 3))} min, avant que tu les oublies.`, lien: `#/cartes/revision/${l}` }
  return { title: 'Tout est fait', body: 'Rien à revoir pour le moment. À la prochaine séance.', lien: '#/', calme: true }
}
function heurePlus(h, min) {
  const [a, b] = h.split(':').map(Number), t = Math.max(0, Math.min(1439, a * 60 + b + min))
  return `${p2(Math.floor(t / 60))}:${p2(t % 60)}`
}

const attendre = (r) => new Promise((ok, non) => { r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error) })
async function lireEtat() {
  const ouverture = indexedDB.open('langues')
  // Base absente : ne pas en créer une vide à la place de l'app.
  ouverture.onupgradeneeded = () => ouverture.transaction.abort()
  const base = await attendre(ouverture)
  try {
    const tx = base.transaction(['seances', 'cartes', 'reglages'], 'readwrite')
    const [seances, cartes, reglages] = await Promise.all(['seances', 'cartes', 'reglages'].map((t) => attendre(tx.objectStore(t).getAll())))
    const r = (cle, defaut) => reglages.find((x) => x.cle === cle)?.valeur ?? defaut
    const maintenant = Date.now(), fin = new Date().setHours(23, 59, 59, 999), vide = { jours: [], heure: '18:00' }
    tx.objectStore('reglages').put({ cle: 'dernierRappel', valeur: maintenant })
    const d = new Date(), lundi = jourDe(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))
    const faits = new Set([...r('leconsAcquises', []), ...r('blocsAnglais', [])])
    const dues = (l) => { const x = cartes.filter((c) => c.langue === l && (!c.apres || faits.has(c.apres))); return x.filter((c) => c.fsrs.reps > 0 && c.fsrs.dueAt <= fin).length + Math.min(5, x.filter((c) => !c.fsrs.reps).length) }
    return { maintenant, seances, creneaux: r('creneaux', { en: vide, es: vide }), dues: { en: dues('en'), es: dues('es') }, test: r('rdvTest', { jour: 6, heure: '18:00' }), depuis: r('creneauxDepuis', ''), testFait: !r('controlePret', false) || r('controles', []).some((t) => t.jour >= lundi) }
  } finally { base.close() }
}
async function rappeler() {
  let m
  try { m = ecrireMessage(await lireEtat()) } catch { m = { title: 'Langues', body: 'Ta journée est prête.', lien: '#/' } }
  // iPhone : chaque réveil doit afficher quelque chose, sinon l'abonnement est retiré.
  await self.registration.showNotification(m.title, { body: m.body, icon: 'icone-192.png', badge: 'icone-192.png', tag: 'rappel', renotify: !m.calme, silent: !!m.calme, data: m.lien })
}
self.addEventListener('push', (e) => e.waitUntil(rappeler()))
self.addEventListener('message', (e) => { if (e.data === 'essai-rappel') e.waitUntil(rappeler()) })
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data ?? '#/', self.registration.scope).href
  e.waitUntil((async () => {
    const f = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]
    if (!f) return self.clients.openWindow(url)
    await f.focus()
    f.postMessage({ aller: e.notification.data ?? '#/' })
  })())
})
