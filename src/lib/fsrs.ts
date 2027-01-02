import { DefaultScheduler, type Grade } from 'ts-fsrs'
import { jour } from './dates'
import { db, nouvelId, type Carte, type EtatFsrs, type Langue, type Revision } from './db'

export const NOUVELLES_PAR_JOUR = 10
/** Mots déjà connus (« Facile » dès la première fois) : ils ne comptent pas dans les 10, jusqu'à cette limite. */
export const CONNUS_PAR_JOUR = 30
const planificateur = DefaultScheduler({ desiredRetention: 0.9, maximumInterval: 365, enableFuzz: true })
type Planificateur = Awaited<typeof planificateur>
type CarteLib = ReturnType<Planificateur['newCard']>

const versLib = (e: EtatFsrs) => ({ ...e, dueAt: new Date(e.dueAt), lastReviewAt: e.lastReviewAt === null ? null : new Date(e.lastReviewAt) }) as CarteLib
const depuisLib = (c: CarteLib): EtatFsrs => ({ ...c, dueAt: c.dueAt.getTime(), lastReviewAt: c.lastReviewAt?.getTime() ?? null }) as EtatFsrs

/** État d'une carte jamais vue. Écrit ici pour rester synchrone et ne pas dépendre de crypto.randomUUID. */
export function etatNeuf(id: string, ts = Date.now()): EtatFsrs {
  return { cardId: id, dueAt: ts, lastReviewAt: null, stability: 0, stabilityFast: 0, difficulty: 0, state: 0, scheduleStatus: 'new', reps: 0, lapses: 0, scheduledDays: 0, learningStep: 0 }
}

/** Les 4 suites possibles, de « À revoir » (1) à « Facile » (4). */
export async function apercu(e: EtatFsrs, ts = Date.now()): Promise<Record<number, EtatFsrs>> {
  const p = await planificateur
  const r: Record<number, EtatFsrs> = {}
  for (const { grade, card } of p.preview({ card: versLib(e), now: new Date(ts) })) r[grade] = depuisLib(card as CarteLib)
  return r
}
export async function noter(e: EtatFsrs, note: number, ts = Date.now()): Promise<EtatFsrs> {
  const p = await planificateur
  return depuisLib(p.review({ card: versLib(e), grade: note as Grade, now: new Date(ts) }).card as CarteLib)
}

/**
 * Cartes à voir maintenant : apprentissage en cours, puis deux révisions pour une nouvelle (10 nouvelles par jour et par paquet).
 * Une révision prévue aujourd'hui est proposée dès le matin.
 */
export function aVoir(cartes: Carte[], revisions: Revision[], langue: Langue, ts = Date.now()): Carte[] {
  const auj = jour(new Date(ts))
  const premieres = revisions.filter((r) => r.langue === langue && r.nouvelle && r.jour === auj)
  const connus = premieres.filter((r) => r.note === 4).length
  const vues = premieres.length - Math.min(connus, CONNUS_PAR_JOUR)
  const paquet = cartes.filter((c) => c.langue === langue)
  const courte = (c: Carte) => c.fsrs.reps > 0 && c.fsrs.dueAt - (c.fsrs.lastReviewAt ?? 0) < 43_200_000
  const parDate = (a: Carte, b: Carte) => a.fsrs.dueAt - b.fsrs.dueAt
  const apprentissage = paquet.filter((c) => courte(c) && c.fsrs.dueAt <= ts).sort(parDate)
  const revoir = paquet.filter((c) => c.fsrs.reps > 0 && !courte(c) && jour(new Date(c.fsrs.dueAt)) <= auj).sort(parDate)
  const neuves = paquet.filter((c) => c.fsrs.reps === 0).sort((a, b) => a.cree - b.cree).slice(0, Math.max(0, NOUVELLES_PAR_JOUR - vues))
  // Plus rien d'autre : on n'attend pas les dernières minutes d'une carte ratée.
  const bientot = paquet.filter((c) => courte(c) && c.fsrs.dueAt > ts && c.fsrs.dueAt <= ts + 20 * 60_000).sort(parDate)
  // Les nouvelles sont mêlées aux révisions : placées à la fin, elles n'arrivaient jamais dans une série courte.
  const melees: Carte[] = []
  for (let n = revisions.filter((r) => r.langue === langue && r.jour === auj).length; revoir.length || neuves.length; n++) melees.push((neuves.length && (n % 3 === 2 || !revoir.length) ? neuves : revoir).shift()!)
  return [...apprentissage, ...melees, ...bientot]
}

export async function enregistrerRevision(c: Carte, note: number, ts = Date.now()) {
  const fsrs = await noter(c.fsrs, note, ts)
  await db.transaction('rw', db.cartes, db.revisions, async () => {
    await db.cartes.update(c.id, { fsrs })
    await db.revisions.add({ id: nouvelId(), carteId: c.id, langue: c.langue, note, nouvelle: c.fsrs.reps === 0, jour: jour(new Date(ts)), ts })
  })
}

export function delai(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000))
  if (min < 60) return `${min} min`
  if (min < 1440) return `${Math.round(min / 60)} h`
  const j = Math.round(min / 1440)
  return j < 31 ? `${j} j` : j < 365 ? `${Math.round(j / 30)} mois` : '1 an'
}
