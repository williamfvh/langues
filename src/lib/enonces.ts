import espagnolTxt from '../data/espagnol-diagnostic.txt?raw'
import toeflTxt from '../data/toefl-itp-diagnostic.txt?raw'
import { cle, echapper, lireTxt, type Lue } from './cartes'
import { lire, type Carte } from './db'
import { LECONS } from './espagnol'
import { SEANCES_EN, STRUCTURE, SUITES } from './parcours'
import { decouper, QUESTIONS, type Question } from './written'

/** Ce qu'on attend dans chaque phrase à trou : sans cette ligne, on ne sait pas quoi chercher. */
export const CONSIGNES: Record<string, string> = {
  'passe-reguliers': 'Mets le verbe au passé simple', 'passe-irreguliers': 'Mets le verbe au passé simple', ser: 'Conjugue ser au présent', estar: 'Ser ou estar ?',
  imparfait: "Mets le verbe à l'imparfait", 'passe-ou-imparfait': 'Passé simple ou imparfait ?', 'futur-proche': 'Futur proche : ir a + infinitif', 'reperes-futur': 'Projets : querer, pensar, tener que, tener ganas de…',
  'pronoms-directs': 'Quel pronom ? lo, la, los ou las', 'pronoms-indirects': 'Quel pronom ? me, te, le, la, se…', 'subjonctif-formes': 'Subjonctif ou infinitif ?', 'subjonctif-emplois': 'Subjonctif ou indicatif ?',
  'passe-compose': 'Passé composé ou passé simple ?', 'por-para': 'Por ou para ?', imperatif: 'Donne un ordre ou un conseil', 'futur-conditionnel': 'Futur ou conditionnel ?',
}

/* ---------- Textes des cartes ---------- */
/** Les 4 parties sont soulignées, comme au TOEFL : une seule donnerait la réponse. */
export const rectoEcrit = (q: Question) => `Trouve l'erreur :<br><i>${decouper(q.phrase).map((m) => (m.lettre ? `<u>${echapper(m.texte)}</u>` : echapper(m.texte))).join('')}</i>`
const hacher = (t: string) => { let h = 7; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h }
/** Les 4 choix, dans un ordre qui ne change pas d'une fois à l'autre. */
export const rectoChoix = (q: { phrase: string; choix: string[] }) =>
  `Choisis la bonne réponse :<br><i>${echapper(q.phrase)}</i><ul>${[...q.choix].sort((a, b) => hacher(q.phrase + a) - hacher(q.phrase + b)).map((c) => `<li>${echapper(c)}</li>`).join('')}</ul>`
export const rectoTrou = (lecon: string, phrase: string) => `${CONSIGNES[lecon]}<br><i>${echapper(phrase)}</i>`

/* ---------- Pas de carte de cours avant le cours ---------- */
/** Bloc du parcours où une règle d'anglais est expliquée. */
export function blocDeRegle(regle: string): string | undefined {
  for (const s of SEANCES_EN) { const i = s.blocs.findIndex((b) => b.regle === regle); if (i >= 0) return `${s.id}/${i}` }
}
/** Leçon à faire avant de voir une question, d'après sa clé. */
export function leconDe(question: string): string | undefined {
  if (question.startsWith('es:')) return question.split(':')[1]
  const q = QUESTIONS.find((x) => x.id === question) ?? STRUCTURE.find((x) => x.id === question)
  return q && blocDeRegle(q.regle)
}
const DIAGNOSTIC: [string, string][] = [
  ['in the book', 'accord'], ['fossil', 'nombre'], ['harmonized', 'pronom'], ['Penguins', 'forme'], ['Bees', 'verbe'], ['Written Expression', 'parallele'], ['Not until 1900', 'relative'],
  ['The more a muscle', 'parallele'], ['in 1869', 'reduite'], ['Structure partie A', 'reduite'], ['Structure : temps', 'reduite'],
  ['SER ou ESTAR', 'estar'], ['de SALIR', 'passe-reguliers'], ['de VIAJAR', 'passe-reguliers'], ['Rester tard', 'passe-reguliers'], ['Passé simple de VER', 'passe-irreguliers'],
]
export const cartesDiagnostic = (l: 'en' | 'es'): Lue[] => lireTxt(l === 'en' ? toeflTxt : espagnolTxt).cartes.map((c) => {
  const d = DIAGNOSTIC.find(([t]) => c.recto.includes(t))?.[1]
  return { ...c, apres: d && (blocDeRegle(d) ?? d) }
})

/** Leçons et blocs déjà faits. */
export const lireFaits = async () => new Set([...await lire<string[]>('leconsAcquises', []), ...await lire<string[]>('blocsAnglais', [])])
/** Une carte de grammaire attend que sa leçon soit faite. Sa progression est gardée. */
export const pretes = (cartes: Carte[], faits: Set<string>) => cartes.filter((c) => !c.apres || faits.has(c.apres))

/** Pour chaque carte connue, ancienne ou nouvelle forme : son bon texte et sa leçon. */
export function fichier() {
  const m = new Map<string, { recto: string; apres?: string }>()
  const note = (recto: string, apres: string | undefined, ...anciens: string[]) => { for (const r of [recto, ...anciens]) m.set(cle(r), { recto, apres }) }
  for (const q of QUESTIONS) note(rectoEcrit(q), blocDeRegle(q.regle))
  for (const q of STRUCTURE) note(rectoChoix(q), blocDeRegle(q.regle), `Complète :<br><i>${echapper(q.phrase)}</i>`)
  for (const l of LECONS) for (const t of [...l.trous, ...SUITES[l.id].trous]) note(rectoTrou(l.id, t.phrase), l.id, `<i>${echapper(t.phrase)}</i>`)
  for (const c of [...cartesDiagnostic('en'), ...cartesDiagnostic('es')]) note(c.recto, c.apres, ...(c.recto.startsWith('Choisis') ? [`Complète :<br><i>${c.recto.split('<i>')[1].split('</i>')[0]}</i>`] : []))
  return m
}
