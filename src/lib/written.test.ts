import { expect, test } from 'vitest'
import { choisir, decouper, fautif, QUESTIONS, REGLES } from './written'
import { PLAN } from './conseil'

test('40 questions bien formées : 4 parties, une lettre, une correction différente', () => {
  expect(QUESTIONS.length).toBeGreaterThanOrEqual(40)
  expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
  for (const q of QUESTIONS) {
    expect(decouper(q.phrase).filter((m) => m.lettre).map((m) => m.lettre), q.id).toEqual(['A', 'B', 'C', 'D'])
    expect('ABCD', q.id).toContain(q.erreur)
    expect(REGLES[q.regle], q.id).toBeTruthy()
    expect(q.correction, q.id).not.toBe(fautif(q))
    expect(q.explication.length, q.id).toBeGreaterThan(20)
  }
  for (const l of 'ABCD') expect(QUESTIONS.filter((q) => q.erreur === l).length, l).toBeGreaterThanOrEqual(8)
  for (const p of PLAN) if (p.regle) expect(REGLES[p.regle]).toBeTruthy()
})
test('choix : règle demandée, puis jamais vues, puis ratées', () => {
  expect(choisir(QUESTIONS, [], 10, 'pronom').every((q) => q.regle === 'pronom')).toBe(true)
  expect(choisir(QUESTIONS, [], 20)).toHaveLength(20)
  const rep = QUESTIONS.slice(1).map((q, i) => ({ id: q.id, question: q.id, regle: q.regle, juste: i !== 5, ms: 1, ts: i }))
  expect(new Set(choisir(QUESTIONS, rep, 2).map((q) => q.id))).toEqual(new Set([QUESTIONS[0].id, QUESTIONS[6].id]))
})
