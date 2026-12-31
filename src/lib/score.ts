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

/** Taux par compétence : 40 dernières réponses, comparées aux 40 d'avant. Rien sous 10 réponses, trop peu pour juger. */
export const COMPETENCES: { id: string; langue: 'en' | 'es'; nom: string; est: (r: string) => boolean }[] = [
  { id: 'L', langue: 'en', nom: 'Listening', est: (r) => r === 'ecoute' || r === 'expose' },
  { id: 'S', langue: 'en', nom: 'Structure', est: (r) => !r.startsWith('es-') && !['ecoute', 'expose', 'lecture'].includes(r) },
  { id: 'R', langue: 'en', nom: 'Reading', est: (r) => r === 'lecture' },
  { id: 'g', langue: 'es', nom: 'Grammaire', est: (r) => r.startsWith('es-') && !['es-comprension', 'es-vocabulaire', 'es-traduction'].includes(r) },
  { id: 'v', langue: 'es', nom: 'Vocabulaire', est: (r) => r === 'es-vocabulaire' },
  { id: 'c', langue: 'es', nom: 'Compréhension', est: (r) => r === 'es-comprension' },
  { id: 't', langue: 'es', nom: 'Traduction', est: (r) => r === 'es-traduction' },
]
export function parCompetence(reponses: Reponse[]) {
  const tri = [...reponses].sort((a, b) => b.ts - a.ts), taux = (l: Reponse[]) => l.filter((r) => r.juste).length / l.length
  return COMPETENCES.map((c) => {
    const l = tri.filter((r) => c.est(r.regle)), avant = l.slice(40, 80)
    return { ...c, sur: Math.min(40, l.length), taux: l.length >= 10 ? taux(l.slice(0, 40)) : null, ecart: avant.length >= 20 ? Math.round((taux(l.slice(0, 40)) - taux(avant)) * 100) : null }
  })
}

/** Taux par règle sur les 20 dernières réponses : la moyenne depuis le début cacherait les progrès. */
export function parRegle(reponses: Reponse[]): { regle: string; taux: number; sur: number; total: number }[] {
  const g = new Map<string, Reponse[]>()
  for (const r of [...reponses].sort((a, b) => b.ts - a.ts)) g.set(r.regle, [...(g.get(r.regle) ?? []), r])
  return [...g].map(([regle, l]) => {
    const d = l.slice(0, 20)
    return { regle, taux: d.filter((r) => r.juste).length / d.length, sur: d.length, total: l.length }
  }).sort((a, b) => a.taux - b.taux)
}
