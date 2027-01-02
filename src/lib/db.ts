import Dexie, { type Table } from 'dexie'

export type Langue = 'en' | 'es'
export const NOM: Record<Langue, string> = { en: 'Anglais', es: 'Espagnol' }

/** Carte ts-fsrs (modèle FSRS-7), avec les dates en millisecondes pour passer sans perte en JSON. */
export interface EtatFsrs {
  cardId: string
  dueAt: number
  lastReviewAt: number | null
  stability: number
  stabilityFast: number
  difficulty: number
  state: number
  scheduleStatus: string
  reps: number
  lapses: number
  scheduledDays: number
  learningStep: number
}
export interface Carte { id: string; langue: Langue; recto: string; verso: string; note: string; cree: number; fsrs: EtatFsrs; /** Leçon à faire avant de voir la carte. */ apres?: string }
export interface Revision { id: string; carteId: string; langue: Langue; note: number; nouvelle: boolean; jour: string; ts: number }
export type TypeSeance = 'cartes' | 'written' | 'espagnol' | 'test' | 'libre'
export interface Seance { id: string; jour: string; ts: number; langue: Langue; type: TypeSeance; minutes: number; detail: string }
export interface Reponse { id: string; question: string; regle: string; juste: boolean; ms: number; ts: number }
export interface TestBlanc { id: string; jour: string; L: number | null; S: number | null; R: number | null }
/** « cartes » : nombre de cartes créées à partir des erreurs. */
export interface Correction { phrases: { corrigee: string; erreurs: string[] }[]; bilan: string; cartes: number }
/** « attend » : à corriger dès que possible. « souci » : pourquoi le dernier essai a échoué. */
export interface Texte { id: string; lecon: string; ts: number; phrases: string[]; attend?: boolean; essais?: number; souci?: string; correction?: Correction }
export interface Reglage { cle: string; valeur: unknown }

class Base extends Dexie {
  cartes!: Table<Carte, string>
  revisions!: Table<Revision, string>
  seances!: Table<Seance, string>
  reponses!: Table<Reponse, string>
  tests!: Table<TestBlanc, string>
  textes!: Table<Texte, string>
  reglages!: Table<Reglage, string>
  constructor() {
    super('langues')
    this.version(1).stores({
      cartes: 'id, langue', revisions: 'id, carteId, jour', seances: 'id, jour, langue',
      reponses: 'id, question, regle', tests: 'id, jour', textes: 'id, lecon', reglages: 'cle',
    })
    // Point de départ réel : le diagnostic du 13/12/2026.
    this.on('populate', () => {
      this.seances.bulkAdd((['en', 'es'] as Langue[]).map((langue) => ({
        id: `diagnostic-${langue}`, jour: '2026-12-13', ts: new Date(2026, 11, 13, 12).getTime(),
        langue, type: 'libre' as const, minutes: 0, detail: 'Diagnostic',
      })))
    })
  }
}
export const db = new Base()

/** crypto.randomUUID n'existe pas en http sur le réseau local, d'où cette version. */
export function nouvelId(): string {
  const o = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(o, (x) => x.toString(16).padStart(2, '0')).join('')
}

export const DATE_TOEFL = '2027-04-01'
export async function lire<T>(cle: string, defaut: T): Promise<T> {
  const r = await db.reglages.get(cle)
  return r ? (r.valeur as T) : defaut
}
export const ecrire = (cle: string, valeur: unknown) => db.reglages.put({ cle, valeur })
