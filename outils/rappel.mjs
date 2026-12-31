// Réveille le téléphone aux heures choisies. Lancé par .github/workflows/rappels.yml. Aucune dépendance.
import { createPrivateKey, sign } from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const PAS = 20 // minutes couvertes par un passage
const u = (x) => Buffer.from(x).toString('base64url')

/** Moments « jour HH:MM » qui tombent dans ]debut, fin], avec leur heure exacte. */
export function dus(moments, zone, debut, fin) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const jours = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], r = []
  for (let t = Math.floor(debut / 60_000) * 60_000 + 60_000; t <= fin; t += 60_000) {
    const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value]))
    if (moments.includes(`${jours.indexOf(p.weekday)} ${p.hour}:${p.minute}`)) r.push(t)
  }
  return r
}
/** Requête Web Push sans contenu, signée (VAPID). */
export function requete(a, maintenant = Date.now()) {
  const url = new URL(a.e)
  if (url.protocol !== 'https:') throw new Error('adresse invalide')
  const cle = createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: a.d, x: a.x, y: a.y }, format: 'jwk' })
  const corps = `${u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${u(JSON.stringify({ aud: url.origin, exp: Math.floor(maintenant / 1000) + 3600, sub: 'mailto:rappels@example.com' }))}`
  const jeton = `${corps}.${sign('sha256', Buffer.from(corps), { key: cle, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
  return [url.href, { method: 'POST', headers: { authorization: `vapid t=${jeton}, k=${a.p}`, ttl: '5400', urgency: 'high' } }]
}
/** Le passage précédent couvrait jusqu'à PAS minutes après son départ : on reprend là, sans trou ni doublon. */
export function fenetre(maintenant, precedent) {
  const debut = precedent === null ? maintenant - 60_000 : Math.max(precedent + PAS * 60_000, maintenant - 90 * 60_000)
  return [debut, maintenant + PAS * 60_000]
}

async function precedent() {
  const { GITHUB_REPOSITORY: depot, GITHUB_RUN_ID: moi, GITHUB_TOKEN: jeton } = process.env
  const r = await fetch(`https://api.github.com/repos/${depot}/actions/workflows/rappels.yml/runs?event=schedule&per_page=10`, { headers: { authorization: `Bearer ${jeton}`, accept: 'application/vnd.github+json' } })
  if (!r.ok) throw new Error(`Historique illisible (${r.status})`)
  const l = (await r.json()).workflow_runs.filter((x) => String(x.id) !== moi && x.conclusion !== 'cancelled').map((x) => Date.parse(x.run_started_at))
  return l.length ? Math.max(...l) : null
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const codes = (process.env.RAPPELS ?? '').split(/\s+/).filter(Boolean)
  if (!codes.length) { console.log('Pas encore de code de rappel dans les secrets.'); process.exit(0) }
  const abos = codes.map((c) => JSON.parse(Buffer.from(c, 'base64').toString()))
  const essai = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch'
  const [debut, fin] = fenetre(Date.now(), essai ? null : await precedent())
  const file = abos.flatMap((a, i) => (essai ? [Date.now()] : dus(a.m, a.z, debut, fin)).map((t) => ({ a, i, t }))).sort((x, y) => x.t - y.t)
  console.log(`${file.length} rappel(s) à envoyer.`)
  let rate = false
  for (const { a, i, t } of file) {
    if (t > Date.now()) await new Promise((r) => setTimeout(r, t - Date.now()))
    const r = await fetch(...requete(a)).catch(() => ({ ok: false, status: 'réseau' }))
    // Jamais l'adresse dans le journal : il est public.
    console.log(`Appareil ${i + 1} : ${r.ok ? 'envoyé' : `échec (${r.status})`}`)
    if (!r.ok) rate = true
  }
  if (rate) { console.log("Si l'échec est 404 ou 410 : refais « Activer » dans les réglages de l'app et remplace le secret."); process.exit(1) }
}
