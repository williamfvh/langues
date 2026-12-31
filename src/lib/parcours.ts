import dialogues from '../data/ecoute.json'
import suite from '../data/espagnol-suite.json'
import exposes from '../data/exposes.json'
import lectures from '../data/lectures.json'
import anglais from '../data/seances-anglais.json'
import structure from '../data/structure.json'
import type { Reponse } from './db'
import { LECONS, type Lecon, type Trou } from './espagnol'
import { QUESTIONS } from './written'

/* ---------- Anglais ---------- */
export interface Bloc { type: 'written' | 'structure' | 'ecoute' | 'expose' | 'lecture'; regle?: string; n?: number; debut?: number; id?: string }
export interface SeanceAnglais { id: string; titre: string; cours: string[]; blocs: Bloc[] }
export interface QcmTexte { q: string; choix: string[]; explication: string }
export const SEANCES_EN = anglais.seances as SeanceAnglais[]
export const STRUCTURE = structure.questions
export const DIALOGUES = dialogues.dialogues
export const EXPOSES = exposes.textes as unknown as { id: string; titre: string; lignes: [1 | 2, string][]; questions: QcmTexte[] }[]
export const LECTURES = lectures.textes as unknown as { id: string; titre: string; paragraphes: string[]; questions: QcmTexte[]; mots: [string, string, string][] }[]

export const NOM_BLOC: Record<Bloc['type'], string> = { written: "Trouver l'erreur", structure: 'Compléter la phrase', ecoute: 'Dialogues à écouter', expose: 'Écoute longue', lecture: 'Lecture' }
export const minutesBloc = (b: Bloc) => (b.type === 'expose' ? 6 : b.type === 'lecture' ? 9 : Math.round((b.n ?? 10) * 0.9))
export const cleBloc = (s: SeanceAnglais, i: number) => `${s.id}/${i}`
/** Premier bloc pas encore fait, dans l'ordre du parcours. */
export function prochainBloc(faits: string[], id?: string): { seance: SeanceAnglais; index: number } | null {
  for (const s of SEANCES_EN) {
    if (id && s.id !== id) continue
    const i = s.blocs.findIndex((_, k) => !faits.includes(cleBloc(s, k)))
    if (i >= 0) return { seance: s, index: i }
  }
  return null
}
/** Les mélanges ne portent que sur les règles des séances précédentes : on révise, on ne découvre pas. */
export function reglesVues(id: string): string[] {
  const i = SEANCES_EN.findIndex((s) => s.id === id)
  return SEANCES_EN.slice(0, i).flatMap((s) => s.blocs.filter((b) => b.type === 'written' && b.regle).map((b) => b.regle!))
}
export const questionsMelange = (id: string) => { const r = reglesVues(id); return r.length ? QUESTIONS.filter((q) => r.includes(q.regle)) : QUESTIONS }

/* ---------- Espagnol ---------- */
export interface Mot { fr: string; es: string; phrase: string; dico?: string; indice?: string; autres?: string[] }
export interface Suite { titre: string; texte: string[]; questions: { q: string; choix: string[] }[]; mots: Mot[]; trous: Trou[]; oral: string }
export const SUITES = suite.suites as unknown as Record<string, Suite>
export type TypeEs = 'regle' | 'ecoute' | 'melange'
export interface SeanceEs { id: string; type: TypeEs; lecon: Lecon }
export const NOM_ES: Record<TypeEs, string> = { regle: 'Règle', ecoute: 'Écoute et mots', melange: 'Mélange et oral' }
/** 3 séances par point : la règle garde l'id de la leçon, pour ne pas perdre la progression de la version 1. */
export const SEANCES_ES: SeanceEs[] = LECONS.flatMap((lecon) => [
  { id: lecon.id, type: 'regle', lecon }, { id: `${lecon.id}-ecoute`, type: 'ecoute', lecon }, { id: `${lecon.id}-melange`, type: 'melange', lecon },
])
export const prochaineEs = (faites: string[]) => SEANCES_ES.find((s) => !faites.includes(s.id)) ?? null

export interface TrouSuivi { cle: string; regle: string; trou: Trou }
export const trousLecon = (l: Lecon): TrouSuivi[] => l.trous.map((trou, i) => ({ cle: `es:${l.id}:a${i}`, regle: `es-${l.id}`, trou }))
const tous = (l: Lecon): TrouSuivi[] => [...SUITES[l.id].trous.map((trou, i) => ({ cle: `es:${l.id}:b${i}`, regle: `es-${l.id}`, trou })), ...trousLecon(l)]

/** Un trou de chaque leçon vue, à tour de rôle, en commençant par les ratés, puis les jamais vus, puis les plus anciens. */
export function melanger(jusqua: Lecon, reponses: Reponse[], n = 12, hasard = Math.random): TrouSuivi[] {
  const derniere = new Map<string, Reponse>()
  for (const r of [...reponses].sort((a, b) => a.ts - b.ts)) derniere.set(r.question, r)
  const rang = (t: TrouSuivi) => { const r = derniere.get(t.cle); return !r ? 1 : r.juste ? 2 : 0 }
  const piles = LECONS.slice(0, LECONS.indexOf(jusqua) + 1).reverse()
    .map((l) => tous(l).sort((a, b) => rang(a) - rang(b) || (derniere.get(a.cle)?.ts ?? 0) - (derniere.get(b.cle)?.ts ?? 0)))
  const choix: TrouSuivi[] = []
  while (choix.length < n && piles.some((p) => p.length)) for (const p of piles) if (p.length && choix.length < n) choix.push(p.shift()!)
  return choix.map((t) => ({ t, h: hasard() })).sort((a, b) => a.h - b.h).map((x) => x.t)
}
export const titreRegle = (regle: string) => regle === 'es-comprension' ? 'Compréhension' : regle === 'es-vocabulaire' ? 'Vocabulaire' : regle === 'es-traduction' ? 'Traduction' : LECONS.find((l) => `es-${l.id}` === regle)?.titre
