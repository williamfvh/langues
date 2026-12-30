/** Lecture à voix haute par la voix de l'appareil : gratuit, sans compte, et hors ligne si la voix est installée. */
export interface Ligne { texte: string; voix?: 1 | 2 }

let voixChargees: Promise<SpeechSynthesisVoice[]> | null = null
function voix(): Promise<SpeechSynthesisVoice[]> {
  return (voixChargees ??= new Promise((ok) => {
    const v = speechSynthesis.getVoices()
    if (v.length) return ok(v)
    const fin = () => ok(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', fin, { once: true })
    setTimeout(fin, 1500) // Certains téléphones ne déclenchent jamais l'événement.
  }))
}
let lecture = 0
export function taire() { lecture++; if ('speechSynthesis' in window) speechSynthesis.cancel() }

/** Lit les lignes dans l'ordre. Renvoie false si l'appareil n'a rien pu dire. */
export async function dire(lignes: Ligne[], langue: 'en' | 'es', vitesse = 1): Promise<boolean> {
  if (!('speechSynthesis' in window)) return false
  taire()
  const moi = lecture
  const toutes = await voix()
  const region = langue === 'en' ? 'en-US' : 'es-ES'
  const note = (v: SpeechSynthesisVoice) => (v.lang.replace('_', '-') === region ? 2 : 0) + (v.localService ? 1 : 0)
  const bonnes = toutes.filter((v) => v.lang.toLowerCase().startsWith(langue)).sort((a, b) => note(b) - note(a))
  // Liste vide : on tente quand même, Android peut parler sans annoncer ses voix.
  if (toutes.length && !bonnes.length) return false
  for (const l of lignes) {
    if (moi !== lecture) return true
    const reussi = await new Promise<boolean>((ok) => {
      const u = new SpeechSynthesisUtterance(l.texte)
      const seconde = l.voix === 2
      u.lang = bonnes[0]?.lang ?? region
      u.rate = vitesse
      const v = seconde ? bonnes[1] ?? bonnes[0] : bonnes[0]
      if (v) { u.voice = v; u.lang = v.lang }
      if (seconde && bonnes.length < 2) u.pitch = 0.7
      const garde = setTimeout(() => ok(true), 4000 + l.texte.length * 160)
      // Finie aussitôt sans avoir commencé : l'appareil n'a rien dit.
      const depart = Date.now()
      let commencee = false
      u.onstart = () => { commencee = true }
      u.onend = () => { clearTimeout(garde); ok(commencee || Date.now() - depart > 300) }
      u.onerror = (e) => { clearTimeout(garde); ok(e.error === 'interrupted' || e.error === 'canceled') }
      speechSynthesis.speak(u)
    })
    if (!reussi) return moi !== lecture
  }
  return true
}
