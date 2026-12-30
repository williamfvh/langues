import type { Reponse, TestBlanc } from './db'

export const OBJECTIF = 590
export const DEPART = { jour: '2026-12-13', total: 550 }
export type Section = 'L' | 'S' | 'R'
/** Bornes officielles des sections du TOEFL ITP niveau 1, et durée de chaque section. */
export const SECTIONS: Record<Section, { nom: string; min: number; max: number; minutes: number }> = {
  L: { nom: 'Listening', min: 31, max: 68, minutes: 35 },
  S: { nom: 'Structure', min: 31, max: 68, minutes: 25 },
  R: { nom: 'Reading', min: 31, max: 67, minutes: 55 },
}
/** (L + S + R) × 10 / 3, arrondi au point. Null tant qu'une section manque. */
export function total(t: Pick<TestBlanc, Section>): number | null {
  if (t.L === null || t.S === null || t.R === null) return null
  return Math.round(((t.L + t.S + t.R) * 10) / 3)
}
export const SOMME_VISEE = Math.ceil((OBJECTIF * 3) / 10)

/** Taux par règle sur les 20 dernières réponses : la moyenne depuis le début cacherait les progrès. */
export function parRegle(reponses: Reponse[]): { regle: string; taux: number; sur: number; total: number }[] {
  const g = new Map<string, Reponse[]>()
  for (const r of [...reponses].sort((a, b) => b.ts - a.ts)) g.set(r.regle, [...(g.get(r.regle) ?? []), r])
  return [...g].map(([regle, l]) => {
    const d = l.slice(0, 20)
    return { regle, taux: d.filter((r) => r.juste).length / d.length, sur: d.length, total: l.length }
  }).sort((a, b) => a.taux - b.taux)
}
