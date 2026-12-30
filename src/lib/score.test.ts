import { expect, test } from 'vitest'
import { parRegle, SOMME_VISEE, total } from './score'

test('score total ITP', () => {
  expect(total({ L: 59, S: 59, R: 59 })).toBe(590)
  expect(total({ L: 55, S: 55, R: 55 })).toBe(550)
  expect(total({ L: 58, S: 60, R: 58 })).toBe(587) // 586,67
  expect(total({ L: 58, S: 59, R: 58 })).toBe(583) // 583,33
  expect(total({ L: 31, S: 31, R: 31 })).toBe(310)
  expect(total({ L: 68, S: 68, R: 67 })).toBe(677)
  expect(total({ L: null, S: 59, R: 59 })).toBeNull()
  expect(SOMME_VISEE).toBe(177)
})
test('taux par règle : 20 dernières réponses, plus faible d’abord', () => {
  const r = (regle: string, juste: boolean, ts: number) => ({ id: regle + ts, question: 'q', regle, juste, ms: 1, ts })
  const l = [...Array.from({ length: 25 }, (_, i) => r('accord', i >= 5, i)), r('pronom', true, 1), r('pronom', false, 2)]
  expect(parRegle(l)).toEqual([{ regle: 'pronom', taux: 0.5, sur: 2, total: 2 }, { regle: 'accord', taux: 1, sur: 20, total: 25 }])
})
