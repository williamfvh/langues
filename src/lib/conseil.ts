import plan from '../data/plan-toefl.json'
import { ajouter, lundi } from './dates'
import type { Langue, Seance } from './db'

export interface SemainePlan { debut: string; theme: string; section: string; regle?: string }
export const PLAN = plan as SemainePlan[]
export const BUT_ANGLAIS_MIN = 60
export const BUT_ESPAGNOL = 3

export function semaineDuPlan(j: string): (SemainePlan & { numero: number }) | null {
  const i = PLAN.findIndex((s) => s.debut === lundi(j))
  return i < 0 ? null : { ...PLAN[i], numero: i + 1 }
}

/** Les cartes seules sont notées au journal, mais ne remplacent pas une séance. */
export const estSeance = (s: Seance) => s.type !== 'cartes'

export function bilanSemaine(seances: Seance[], langue: Langue, j: string) {
  const l = lundi(j)
  const semaine = seances.filter((s) => s.langue === langue && lundi(s.jour) === l)
  return { nombre: semaine.filter(estSeance).length, minutes: semaine.reduce((t, s) => t + s.minutes, 0) }
}

/** Semaines complètes consécutives sans séance, juste avant la semaine en cours. */
export function semainesVides(seances: Seance[], langue: Langue, j: string): number {
  const faites = new Set(seances.filter((s) => s.langue === langue && estSeance(s)).map((s) => lundi(s.jour)))
  if (!faites.size) return 0
  const premiere = [...faites].sort()[0]
  let n = 0
  for (let l = ajouter(lundi(j), -7); l > premiere && !faites.has(l); l = ajouter(l, -7)) n++
  return n
}

export interface Conseil { titre: string; detail: string; lien: string | null }

export function alerte(seances: Seance[], j: string): { texte: string; langues: Langue[] } | null {
  const vides = (['en', 'es'] as Langue[])
    .map((langue) => ({ langue, n: bilanSemaine(seances, langue, j).nombre ? 0 : semainesVides(seances, langue, j) }))
    .filter((x) => x.n > 0)
  if (!vides.length) return null
  const nom = { en: "d'anglais", es: "d'espagnol" }
  const duree = (n: number) => (n === 1 ? 'La semaine dernière' : `Depuis ${n} semaines`)
  const texte = vides.length === 2 && vides[0].n === vides[1].n
    ? `${duree(vides[0].n)} : aucune séance d'anglais, aucune séance d'espagnol.`
    : vides.map((v) => `${duree(v.n)} : aucune séance ${nom[v.langue]}.`).join(' ')
  return { texte, langues: vides.map((v) => v.langue) }
}

export function conseiller(e: { jour: string; seances: Seance[]; dues: Record<Langue, number>; lecon: string; anglais: string | null; testCetteSemaine: boolean; prevu?: Langue | null; rattraper?: Langue | null; libre?: boolean }): Conseil {
  const { jour, seances, dues } = e
  const p = semaineDuPlan(jour)
  const espagnol: Conseil = { titre: "Séance d'espagnol, 20 min", detail: e.lecon, lien: '#/espagnol/seance' }
  const written: Conseil = {
    titre: "Séance d'anglais",
    detail: e.anglais ?? 'Parcours terminé : 20 questions sur tes points faibles.',
    lien: e.anglais ? '#/anglais/seance' : '#/anglais/entrainement/20',
  }
  const a = alerte(seances, jour)
  if (a && !e.prevu) return a.langues[0] === 'en' ? written : espagnol

  let anglais = written
  if (p?.section === 'Mesure' && !e.testCetteSemaine) anglais = { titre: 'Test blanc', detail: p.theme, lien: '#/progres/tests' }

  if (e.prevu) return e.prevu === 'en' ? (a ? written : anglais) : espagnol

  if (e.rattraper) { const c = e.rattraper === 'en' ? anglais : espagnol; return { ...c, titre: c.titre.replace(/^(Séance d'\w+)/, '$1 à rattraper') } }

  const en = bilanSemaine(seances, 'en', jour).minutes / BUT_ANGLAIS_MIN
  const es = bilanSemaine(seances, 'es', jour).nombre / BUT_ESPAGNOL
  const faitAujourdhui = seances.some((s) => s.jour === jour && estSeance(s))
  // Jour libre choisi dans les horaires : les cartes suffisent. Sinon, à retard égal, l'anglais passe d'abord.
  if (!e.libre && !faitAujourdhui && Math.min(en, es) < 1) return en <= es ? anglais : espagnol
  if (dues.en + dues.es > 0) {
    const l: Langue = dues.en >= dues.es ? 'en' : 'es'
    return { titre: `Cartes ${l === 'en' ? "d'anglais" : "d'espagnol"}, 5 min`, detail: `${dues[l]} ${dues[l] > 1 ? 'cartes' : 'carte'} à voir.`, lien: `#/cartes/revision/${l}` }
  }
  return { titre: "C'est fait pour aujourd'hui", detail: "Rien d'autre à faire. À la prochaine séance.", lien: null }
}
