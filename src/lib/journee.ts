import { useLiveQuery } from 'dexie-react-hooks'
import { conseiller, estSeance, type Conseil } from './conseil'
import { ajouter, lundi, versDate } from './dates'
import { db, lire, NOM, type Langue, type Reponse, type Seance } from './db'
import { leconDe, pretes } from './enonces'
import { LECONS } from './espagnol'
import { aVoir } from './fsrs'
import { aRattraper, prochain, SANS_CRENEAU } from './creneaux'
import { minutesBloc, NOM_BLOC, NOM_ES, prochainBloc, prochaineEs, SEANCES_EN, STRUCTURE, trousLecon, SUITES, type TrouSuivi } from './parcours'
import { QUESTIONS } from './written'
import { useJour } from './ui'

export const CARTES_PAR_SERIE = 12
export interface Etape { id: string; titre: string; detail: string; minutes: number; lien: string; langue: Langue; fait: boolean }
export interface MiniTest { jour: string; en: [number, number]; es: [number, number] }
/** Jour (0 = lundi) et heure du contrôle de la semaine. */
export interface Rdv { jour: number; heure: string }
export const RDV_TEST: Rdv = { jour: 6, heure: '18:00' }

/** Questions dont la dernière réponse est fausse, données avant aujourd'hui : on laisse passer une nuit. « faits » : seulement les leçons déjà faites. */
export function ratees(reponses: Reponse[], avant: string, faits?: Set<string>): Record<Langue, string[]> {
  const der = new Map<string, Reponse>()
  for (const r of [...reponses].sort((a, b) => a.ts - b.ts)) der.set(r.question, r)
  const limite = versDate(avant).getTime()
  const l = [...der.values()].filter((r) => !r.juste && r.ts < limite && (!faits || faits.has(leconDe(r.question) ?? ''))).sort((a, b) => a.ts - b.ts).map((r) => r.question)
  return { en: l.filter((k) => QUESTIONS.some((q) => q.id === k) || STRUCTURE.some((q) => q.id === k)), es: l.filter((k) => trouDe(k)) }
}
/** Retrouve un trou de grammaire à partir de sa clé es:leçon:a3. */
export function trouDe(cle: string): TrouSuivi | null {
  const [, id, k = ''] = cle.split(':'), l = LECONS.find((x) => x.id === id)
  if (!l || !cle.startsWith('es:')) return null
  if (k[0] === 'a') return trousLecon(l)[Number(k.slice(1))] ?? null
  const trou = k[0] === 'b' ? SUITES[id].trous[Number(k.slice(1))] : undefined
  return trou ? { cle, regle: `es-${id}`, trou } : null
}

/** « 12 cartes : 4 nouvelles, 8 déjà vues » */
export const contenu = (n: number, neuves = 0) => `${n} ${n > 1 ? 'cartes' : 'carte'}${neuves ? (neuves === n ? (n > 1 ? ', toutes nouvelles' : ', nouvelle') : ` : ${neuves} ${neuves > 1 ? 'nouvelles' : 'nouvelle'}, ${n - neuves} déjà ${n - neuves > 1 ? 'vues' : 'vue'}`) : ''}`

export function planifier(e: {
  jour: string; seances: Seance[]; dues: Record<Langue, number>; neuves?: Record<Langue, number>; vues: Record<Langue, number>; conseil: Conseil; reste: boolean
  ratees: Record<Langue, number>; erreursFaites: Langue[]; tests: MiniTest[]; rdvTest: Rdv; assezVu: boolean
}): Etape[] {
  const etapes: Etape[] = []
  const faites = e.seances.filter((s) => s.jour === e.jour && estSeance(s)).sort((a, b) => a.ts - b.ts)
  const deLien = (l: string | null): Langue => (l?.includes('espagnol') || l?.endsWith('/es') ? 'es' : 'en')
  const aFaire = e.conseil.lien && !e.conseil.lien.startsWith('#/cartes') && (!faites.length || e.reste) ? e.conseil : null
  const principale: Langue = aFaire ? deLien(aFaire.lien) : faites[0]?.langue ?? deLien(e.conseil.lien)

  // 1. Les cartes d'abord : court, facile à commencer.
  for (const l of [principale, principale === 'en' ? 'es' : 'en'] as Langue[]) {
    const n = Math.min(CARTES_PAR_SERIE, e.dues[l]), fait = e.vues[l] > 0 && (e.vues[l] >= CARTES_PAR_SERIE || !e.dues[l])
    if (fait || n) etapes.push({ id: `cartes-${l}`, langue: l, fait, titre: `Cartes ${l === 'en' ? "d'anglais" : "d'espagnol"}`, detail: fait ? `${e.vues[l]} vues aujourd'hui` : contenu(n, e.neuves?.[l]), minutes: Math.max(1, Math.round(n / 3)), lien: `#/cartes/revision/${l}` })
  }
  // 2. La séance, juste après les cartes de la même langue.
  const seances: Etape[] = []
  faites.forEach((s, i) => { if (faites.findIndex((x) => x.langue === s.langue) === i) seances.push({ id: `seance-${s.langue}`, langue: s.langue, fait: true, titre: `Séance d${s.langue === 'en' ? "'anglais" : "'espagnol"}`, detail: s.detail, minutes: s.minutes, lien: '#/progres' }) })
  if (aFaire) seances.push({ id: `seance-${principale}`, langue: principale, fait: false, titre: aFaire.titre.replace(/, \d+ min$/, ''), detail: aFaire.detail, minutes: principale === 'es' ? 20 : 15, lien: aFaire.lien! })
  etapes.splice(etapes[0]?.langue === principale ? 1 : 0, 0, ...seances)
  // 3. Les erreurs des autres jours.
  for (const l of ['en', 'es'] as Langue[]) {
    const fait = e.erreursFaites.includes(l), n = Math.min(8, e.ratees[l])
    if (fait || n >= 4) etapes.push({ id: `erreurs-${l}`, langue: l, fait, titre: `Tes erreurs en ${NOM[l].toLowerCase()}`, detail: fait ? 'Reprises aujourd’hui' : `${n} questions ratées, à refaire`, minutes: Math.max(2, Math.round(n / 2)), lien: `#/erreurs/${l}` })
  }
  // 4. Le contrôle de la semaine, à partir du jour choisi.
  const test = e.tests.find((t) => lundi(t.jour) === lundi(e.jour))
  if (e.assezVu && (test ? test.jour === e.jour : e.jour >= ajouter(lundi(e.jour), e.rdvTest.jour))) etapes.push({ id: 'controle', langue: 'en', fait: !!test, titre: 'Contrôle de la semaine', detail: test ? `${test.en[0] + test.es[0]} sur ${test.en[1] + test.es[1]}` : '16 questions, corrigées à la fin', minutes: 8, lien: '#/controle' })
  return etapes
}

/** Tout ce que l'app propose aujourd'hui. */
export function useJournee(): { etapes: Etape[]; suivante: Etape | null; conseil: Conseil; libre: boolean; controlable: boolean } | undefined {
  const j = useJour()
  return useLiveQuery(async () => {
    const [seances, cartes, revisions, reponses, testsBlancs, acquises, blocs, creneaux, tests, rdvTest, fEn, fEs, depuis] = await Promise.all([
      db.seances.toArray(), db.cartes.toArray(), db.revisions.toArray(), db.reponses.toArray(), db.tests.toArray(),
      lire<string[]>('leconsAcquises', []), lire<string[]>('blocsAnglais', []), lire('creneaux', SANS_CRENEAU), lire<MiniTest[]>('controles', []), lire('rdvTest', RDV_TEST), lire('erreurs-en', ''), lire('erreurs-es', ''), lire('creneauxDepuis', '')])
    const faits = new Set([...acquises, ...blocs]), vues = pretes(cartes, faits)
    const suite = prochaineEs(acquises), bloc = prochainBloc(blocs), rdv = prochain(creneaux, seances, j)
    const files = { en: aVoir(vues, revisions, 'en'), es: aVoir(vues, revisions, 'es') }, dues = { en: files.en.length, es: files.es.length }
    const nouvelles = (l: Langue) => files[l].slice(0, CARTES_PAR_SERIE).filter((c) => !c.fsrs.reps).length
    const auj = revisions.filter((r) => r.jour === j)
    const conseil = conseiller({ jour: j, seances, dues, lecon: suite ? `${suite.lecon.titre}. ${NOM_ES[suite.type]}.` : 'Programme terminé : choisis une leçon à refaire.',
      anglais: bloc && `${bloc.seance.titre}. ${NOM_BLOC[bloc.seance.blocs[bloc.index].type]}, ${minutesBloc(bloc.seance.blocs[bloc.index])} min. Séance ${SEANCES_EN.indexOf(bloc.seance) + 1} sur ${SEANCES_EN.length}.`,
      testCetteSemaine: testsBlancs.some((t) => lundi(t.jour) === lundi(j)), prevu: rdv?.jour === j ? rdv.langue : null, rattraper: aRattraper(creneaux, seances, j, depuis), libre: !!rdv })
    const r = ratees(reponses, j, faits)
    const controlable = new Set(reponses.map((x) => x.question)).size >= 16 && QUESTIONS.some((q) => faits.has(leconDe(q.id)!)) && LECONS.some((l) => faits.has(l.id))
    const etapes = planifier({ jour: j, seances, dues, neuves: { en: nouvelles('en'), es: nouvelles('es') }, vues: { en: auj.filter((x) => x.langue === 'en').length, es: auj.filter((x) => x.langue === 'es').length }, conseil, reste: rdv?.jour === j,
      ratees: { en: r.en.length, es: r.es.length }, erreursFaites: (['en', 'es'] as Langue[]).filter((l) => (l === 'en' ? fEn : fEs) === j), tests, rdvTest, assezVu: controlable })
    return { etapes, suivante: etapes.find((x) => !x.fait) ?? null, conseil, controlable, libre: !!rdv && !etapes.some((x) => x.id.startsWith('seance-')) }
  }, [j])
}
