import { type Creneaux } from './creneaux'
import type { Rdv } from './journee'

/**
 * Notifications sans serveur à moi : une tâche GitHub gratuite réveille le téléphone à l'heure dite, avec un message vide.
 * C'est le téléphone qui regarde tes séances et écrit le texte : rien de ta progression ne sort de l'appareil.
 */
export interface Abonnement { code: string; moments: string[]; depuis: number }
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** Moments de la semaine, « 0 18:00 » = lundi 18 h : un rappel par jour, une relance 2 h après les séances, et le contrôle. */
export function moments(c: Creneaux, test: Rdv): string[] {
  const s = new Set<string>([`${test.jour} ${test.heure}`])
  const plus2h = (h: string) => { const [a, b] = h.split(':').map(Number); return a + 2 <= 22 ? `${String(a + 2).padStart(2, '0')}:${String(b).padStart(2, '0')}` : null }
  for (let n = 0; n < 7; n++) {
    const du = (['en', 'es'] as const).filter((l) => c[l].jours.includes(n)).map((l) => c[l].heure)
    for (const h of du) { s.add(`${n} ${h}`); const p = plus2h(h); if (p) s.add(`${n} ${p}`) }
    if (!du.length && (c.en.jours.length || c.es.jours.length)) s.add(`${n} ${(c.es.jours.length ? c.es : c.en).heure}`)
  }
  return [...s].sort()
}

export type Etat = 'pret' | 'refuse' | 'installer' | 'impossible'
export function etatAppareil(): Etat {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios && !matchMedia('(display-mode: standalone)').matches) return 'installer'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'impossible'
  return Notification.permission === 'denied' ? 'refuse' : 'pret'
}

export const coder = (o: unknown) => btoa(JSON.stringify(o))

/** Crée la clé et l'abonnement sur l'appareil. Le code obtenu se colle dans les secrets GitHub. */
export async function abonner(m: string[]): Promise<Abonnement> {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications refusées. Autorise-les dans les réglages du téléphone, puis recommence.')
  const sw = await navigator.serviceWorker.ready
  await (await sw.pushManager.getSubscription())?.unsubscribe()
  const cle = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const publique = b64u(await crypto.subtle.exportKey('raw', cle.publicKey))
  const { d, x, y } = await crypto.subtle.exportKey('jwk', cle.privateKey)
  const abo = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publique })
  const secret = { e: abo.endpoint, p: publique, d, x, y, z: Intl.DateTimeFormat().resolvedOptions().timeZone }
  return { code: coder({ ...secret, m }), moments: m, depuis: Date.now() }
}
/** Même abonnement, nouveaux horaires. */
export const recoder = (a: Abonnement, m: string[]): Abonnement => ({ ...a, code: coder({ ...JSON.parse(atob(a.code)), m }), moments: m })
