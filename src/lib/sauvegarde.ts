import { creneauxValides } from './creneaux'
import { db } from './db'

/** Propres à cet appareil : ils ne voyagent pas dans une sauvegarde. */
const PRIVES = ['rappels', 'cleCorrection']
export const TABLES = ['cartes', 'revisions', 'seances', 'reponses', 'tests', 'textes', 'reglages'] as const
type Nom = (typeof TABLES)[number]
export interface Sauvegarde { app: 'langues'; version: 1; date: string; donnees: Record<Nom, Record<string, unknown>[]> }

export async function exporter(): Promise<Sauvegarde> {
  const donnees = {} as Sauvegarde['donnees']
  await db.transaction('r', db.tables, async () => {
    for (const t of TABLES) donnees[t] = await db.table(t).toArray()
    donnees.reglages = donnees.reglages.filter((r) => !PRIVES.includes(r.cle as string))
  })
  return { app: 'langues', version: 1, date: new Date().toISOString(), donnees }
}

const nombre = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const texte = (x: unknown) => typeof x === 'string'
const jourOk = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
const langueOk = (x: unknown) => x === 'en' || x === 'es'
const scoreOk = (x: unknown) => x === null || nombre(x)

const valide: Record<Nom, (l: any) => boolean> = {
  cartes: (l) => texte(l.id) && langueOk(l.langue) && texte(l.recto) && texte(l.verso) && texte(l.note) && nombre(l.cree)
    && !!l.fsrs && ['dueAt', 'stability', 'stabilityFast', 'difficulty', 'scheduledDays', 'reps', 'lapses', 'state', 'learningStep'].every((c) => nombre(l.fsrs[c])),
  revisions: (l) => texte(l.id) && texte(l.carteId) && langueOk(l.langue) && jourOk(l.jour) && nombre(l.ts),
  seances: (l) => texte(l.id) && jourOk(l.jour) && nombre(l.ts) && langueOk(l.langue) && texte(l.type) && nombre(l.minutes) && texte(l.detail),
  reponses: (l) => texte(l.id) && texte(l.question) && texte(l.regle) && typeof l.juste === 'boolean' && nombre(l.ts),
  tests: (l) => texte(l.id) && jourOk(l.jour) && scoreOk(l.L) && scoreOk(l.S) && scoreOk(l.R),
  textes: (l) => texte(l.id) && texte(l.lecon) && nombre(l.ts) && Array.isArray(l.phrases) && l.phrases.every(texte)
    && (l.correction === undefined || (texte(l.correction?.bilan) && nombre(l.correction.cartes) && Array.isArray(l.correction.phrases) && l.correction.phrases.length === l.phrases.length && l.correction.phrases.every((p: any) => texte(p?.corrigee) && Array.isArray(p.erreurs) && p.erreurs.every(texte)))),
  reglages: (l) => texte(l.cle) && (!['controles', 'testsCourts', 'leconsAcquises', 'blocsAnglais', 'donnes-en', 'donnes-es'].includes(l.cle) || Array.isArray(l.valeur)) && (l.cle !== 'dateToefl' || jourOk(l.valeur)) && (l.cle !== 'creneaux' || creneauxValides(l.valeur)) && (l.cle !== 'theme' || l.valeur === 'clair' || l.valeur === 'sombre'),
}

/** Vérifie tout avant de toucher aux données : un fichier abîmé ne doit rien effacer. */
export function verifier(brut: string): Sauvegarde {
  let s: any
  try { s = JSON.parse(brut) } catch { throw new Error("Ce fichier n'est pas un JSON valide.") }
  if (s?.app !== 'langues' || s.version !== 1 || !s.donnees) throw new Error("Ce fichier n'est pas une sauvegarde de cette application.")
  for (const t of TABLES) {
    if (!Array.isArray(s.donnees[t])) throw new Error(`Sauvegarde incomplète : « ${t} » manque.`)
    if (!s.donnees[t].every((l: unknown) => l && typeof l === 'object' && valide[t](l))) throw new Error(`Sauvegarde abîmée dans « ${t} ». Rien n'a été modifié.`)
  }
  return s
}

export async function restaurer(s: Sauvegarde) {
  await db.transaction('rw', db.tables, async () => {
    const prives = (await db.reglages.bulkGet(PRIVES)).filter((x) => !!x)
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(s.donnees[t].filter((l) => !PRIVES.includes(l.cle as string)))
    }
    await db.reglages.bulkPut(prives)
  })
}
