import donnees from '../data/written-expression.json'
import type { Reponse } from './db'

export const REGLES: Record<string, string> = {
  accord: 'Accord sujet-verbe', nombre: 'Singulier/pluriel', pronom: 'Pronoms', forme: 'Forme des mots',
  verbe: 'Formes verbales', parallele: 'Parallélisme et comparatifs', preposition: 'Prépositions et articles', reduite: 'Sujet + verbe et réduites', relative: 'Relatives et inversions',
  ecoute: 'Listening : dialogues', expose: 'Listening : écoutes longues', lecture: 'Reading',
}
export interface Question { id: string; regle: string; phrase: string; erreur: string; correction: string; explication: string }
export const QUESTIONS = donnees.questions as Question[]
export const SECONDES = 37

export interface Morceau { texte: string; lettre?: string }
export function decouper(phrase: string): Morceau[] {
  let n = 0
  return phrase.split(/(\[[^\]]+\])/).filter(Boolean).map((m) => (m.startsWith('[') ? { texte: m.slice(1, -1), lettre: 'ABCD'[n++] } : { texte: m }))
}
export const fautif = (q: Question) => decouper(q.phrase).find((m) => m.lettre === q.erreur)!.texte

/** Règle demandée d'abord ; ensuite jamais vues, puis ratées, puis les plus anciennes. */
export function choisir<Q extends { id: string; regle: string }>(questions: Q[], reponses: Reponse[], n: number, regle?: string, hasard = Math.random): Q[] {
  const derniere = new Map<string, Reponse>()
  for (const r of [...reponses].sort((a, b) => a.ts - b.ts)) derniere.set(r.question, r)
  const rang = (q: Q) => { const r = derniere.get(q.id); return !r ? 0 : r.juste ? 2 : 1 }
  const triees = questions.map((q) => ({ q, h: hasard() })).sort((a, b) =>
    Number(b.q.regle === regle) - Number(a.q.regle === regle) || rang(a.q) - rang(b.q)
    || (derniere.get(a.q.id)?.ts ?? 0) - (derniere.get(b.q.id)?.ts ?? 0) || a.h - b.h)
  return triees.slice(0, n).sort((a, b) => a.h - b.h).map((x) => x.q)
}
