import espagnolCartes from '../data/espagnol-diagnostic.txt?raw'
import reserveEn from '../data/reserve-en.txt?raw'
import reserveEs from '../data/reserve-es.txt?raw'
import toeflCartes from '../data/toefl-itp-diagnostic.txt?raw'
import { lireTxt } from './cartes'
import { blocDeRegle, CONSIGNES } from './enonces'
import type { Langue } from './db'
import { LECONS, type Trou } from './espagnol'
import { DIALOGUES, EXPOSES, LECTURES, SEANCES_EN, STRUCTURE, SUITES } from './parcours'
import { TRADUCTIONS } from './traduire'
import { decouper, fautif, QUESTIONS, REGLES } from './written'

/** Mots pas encore donnés : l'app en ajoute quelques-uns chaque jour. */
export interface MotReserve { fr: string; mot: string; phrase: string; autres: string[] }
const lireReserve = (t: string): MotReserve[] => t.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
  const [fr = '', mot = '', phrase = '', autres = ''] = l.split('|').map((x) => x.trim())
  return { fr, mot, phrase, autres: autres.split(';').map((x) => x.trim()).filter(Boolean) }
})
export const RESERVE: Record<Langue, MotReserve[]> = { en: lireReserve(reserveEn), es: lireReserve(reserveEs) }

/**
 * Contrôle de tout le contenu. Renvoie la liste des problèmes, vide si tout va bien.
 * Lancé par « npm run build » : un exercice bancal empêche de publier.
 */
export function controler(reserve = RESERVE): string[] {
  const p: string[] = []
  const non = (ok: unknown, ou: string, quoi: string) => { if (!ok) p.push(`${ou} : ${quoi}`) }
  const uniques = (l: string[], ou: string) => { const vus = new Set<string>(); for (const x of l) { non(!vus.has(x), ou, `« ${x} » en double`); vus.add(x) } }
  const propre = (t: string, ou: string) => {
    non(t.trim() === t && t.length > 0, ou, 'texte vide ou espace en trop')
    non(!/ {2}|\bundefined\b|TODO|<|>/.test(t), ou, `texte suspect : ${t.slice(0, 40)}`)
  }
  const trou = (t: Trou, ou: string) => {
    propre(t.phrase, ou); propre(t.explication, ou)
    non(t.phrase.split('___').length === 2, ou, 'il faut un seul trou')
    non(t.reponses.length > 0 && t.reponses.every((r) => r.trim()), ou, 'réponse manquante')
    uniques(t.reponses, ou)
    non(!(/(^|\s)(a|de) ___/i.test(t.phrase) && t.reponses.some((r) => /^el /i.test(r))), ou, '« a el » ou « de el » : il faut « al » ou « del »')
  }
  /** La bonne réponse ne doit pas se repérer à sa longueur. */
  const qcm = (choix: string[], explication: string | undefined, n: number, ou: string) => {
    non(choix.length === n, ou, `${n} choix attendus`); uniques(choix.map((c) => c.toLowerCase()), ou)
    choix.forEach((c) => propre(c, ou))
    if (explication !== undefined) propre(explication, ou)
    const autres = choix.slice(1).map((c) => c.length)
    non(choix[0].length <= Math.max(...autres) * 1.8 + 8, ou, 'la bonne réponse est bien plus longue que les autres')
  }

  // Trouver l'erreur
  uniques([...QUESTIONS, ...STRUCTURE].map((q) => q.id), 'questions')
  uniques(QUESTIONS.map((q) => q.phrase.replace(/[[\]]/g, '')), 'phrases anglaises')
  for (const q of QUESTIONS) {
    non(REGLES[q.regle], q.id, 'règle inconnue'); propre(q.phrase, q.id); propre(q.explication, q.id)
    non(decouper(q.phrase).filter((m) => m.lettre).length === 4, q.id, 'il faut 4 parties soulignées')
    non('ABCD'.includes(q.erreur) && q.erreur.length === 1, q.id, 'lettre fautive invalide')
    non(q.correction.trim() && q.correction !== fautif(q), q.id, 'la correction ne change rien')
  }
  for (const l of 'ABCD') non(QUESTIONS.filter((q) => q.erreur === l).length >= QUESTIONS.length * 0.12, `lettre ${l}`, 'trop rare : la réponse se devine')
  for (const q of STRUCTURE) { non(REGLES[q.regle], q.id, 'règle inconnue'); non(q.phrase.split('___').length === 2, q.id, 'il faut un seul trou'); qcm(q.choix, q.explication, 4, q.id) }
  for (const d of DIALOGUES) { propre(d.a, d.id); propre(d.b, d.id); qcm(d.choix, d.explication, 4, d.id) }
  for (const x of [...EXPOSES, ...LECTURES]) x.questions.forEach((q, i) => qcm(q.choix, q.explication, 4, `${x.id} q${i + 1}`))
  for (const x of LECTURES) x.mots.forEach(([en, fr, ph]) => { propre(en, x.id); propre(fr, x.id); non(ph.split('___').length === 2, x.id, `trou manquant : ${en}`) })

  // Séances anglaises : chaque bloc doit trouver son contenu
  for (const s of SEANCES_EN) s.blocs.forEach((b, i) => {
    const ou = `${s.id} bloc ${i + 1}`
    if (b.type === 'written') non((b.regle ? QUESTIONS.filter((q) => q.regle === b.regle) : QUESTIONS).length >= Math.min(b.n!, 8), ou, 'pas assez de questions')
    if (b.type === 'structure') non(STRUCTURE.filter((q) => !b.regle || q.regle === b.regle).length >= Math.min(b.n!, 8), ou, 'pas assez de questions')
    if (b.type === 'ecoute') non(b.debut! >= 1 && b.debut! - 1 + b.n! <= DIALOGUES.length, ou, 'dialogues manquants')
    if (b.type === 'expose') non(EXPOSES.some((x) => x.id === b.id), ou, 'écoute introuvable')
    if (b.type === 'lecture') non(LECTURES.some((x) => x.id === b.id), ou, 'texte introuvable')
  })

  for (const q of [...QUESTIONS, ...STRUCTURE]) non(blocDeRegle(q.regle), q.id, 'aucune séance n’explique cette règle')

  // Espagnol
  uniques(LECONS.map((l) => l.id), 'leçons')
  const phrases: string[] = []
  for (const l of LECONS) {
    const x = SUITES[l.id]
    non(CONSIGNES[l.id], l.id, 'consigne manquante')
    non(x, l.id, 'suite manquante'); if (!x) continue
    non(l.trous.length === 8 && l.ecrire.length === 5 && x.trous.length === 5 && x.mots.length === 10, l.id, 'nombre d’exercices inattendu')
    ;[...l.trous, ...x.trous].forEach((t, i) => { trou(t, `${l.id} trou ${i + 1}`); phrases.push(t.phrase) })
    x.mots.forEach((m) => { trou({ phrase: m.phrase, reponses: [m.es, ...(m.autres ?? [])], explication: m.fr }, `${l.id} « ${m.fr} »`) })
    x.questions.forEach((q, i) => qcm(q.choix, undefined, 3, `${l.id} question ${i + 1}`))
    x.texte.forEach((t) => propre(t, l.id)); propre(x.oral, l.id)
  }
  uniques(phrases, 'phrases espagnoles')
  uniques(TRADUCTIONS.map((t) => t.fr), 'traductions')
  for (const l of LECONS) non(TRADUCTIONS.filter((t) => t.lecon === l.id).length === 3, l.id, '3 traductions attendues')
  for (const t of TRADUCTIONS) {
    non(LECONS.some((l) => l.id === t.lecon), t.fr, 'leçon inconnue'); propre(t.fr, t.fr); propre(t.es, t.fr); uniques([t.es, ...t.autres], t.fr)
    non(/[.?!]$/.test(t.es) && t.es.includes('?') === t.es.includes('¿'), t.fr, 'ponctuation espagnole')
  }

  // Réserve de mots
  for (const l of ['en', 'es'] as Langue[]) {
    uniques(reserve[l].map((m) => m.phrase), `réserve ${l}`); uniques(reserve[l].map((m) => m.fr), `réserve ${l}`); uniques(reserve[l].map((m) => m.mot.toLowerCase()), `réserve ${l}`)
    for (const m of reserve[l]) {
      const ou = `réserve ${l} « ${m.fr} »`
      trou({ phrase: m.phrase, reponses: [m.mot, ...m.autres], explication: m.fr }, ou)
      non(!new RegExp(`(^|[^\\p{L}])${m.mot}([^\\p{L}]|$)`, 'iu').test(m.phrase), ou, 'la phrase donne la réponse')
      non(/[.?!)]$/.test(m.phrase), ou, 'ponctuation finale manquante')
      const an = l === 'en' && /\b(an?) ___/i.exec(m.phrase)
      if (an) non((an[1].toLowerCase() === 'an') === /^(?!uni|use|eu|one)[aeiou]/i.test(m.mot), ou, '« a » ou « an » ne va pas avec le mot')
    }
  }
  const fiches = [toeflCartes, espagnolCartes].map(lireTxt)
  non(fiches.every((f) => f.cartes.length > 0 && !f.ignorees), 'cartes du diagnostic', 'ligne incomplète')
  for (const c of fiches.flatMap((f) => f.cartes)) {
    const nu = (t: string) => t.replace(/<[^>]*>/g, '').trim().toLowerCase()
    if (c.recto.startsWith("Trouve l'erreur")) non(c.recto.split('<u>').length === 5, nu(c.recto), 'il faut 4 parties soulignées')
    if (c.recto.startsWith('Choisis')) non(c.recto.split('<li>').length === 5 && c.recto.includes(`<li>${c.verso.replace(/<[^>]*>/g, '')}</li>`), nu(c.recto), 'il faut 4 choix, dont le bon')
    non(!c.recto.startsWith('Complète'), nu(c.recto), 'consigne trop vague')
    if (c.recto.includes('___')) for (const r of nu(c.verso).split(' / ')) non(!new RegExp(`(^|[^\\p{L}])${r.replace(/[^\p{L} ]/gu, '.')}([^\\p{L}]|$)`, 'iu').test(nu(c.recto.split('<i>')[1]?.split('</i>')[0] ?? '')), nu(c.recto), 'la phrase donne la réponse')
  }
  return p
}
