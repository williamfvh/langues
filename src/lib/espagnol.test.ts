import { expect, test } from 'vitest'
import { comparer, consigne, LECONS, prochaine } from './espagnol'

test('contenu complet et ordre du programme', () => {
  expect(LECONS).toHaveLength(12)
  expect(LECONS.map((l) => l.point)).toEqual([...LECONS.map((l) => l.point)].sort())
  for (const l of LECONS) {
    expect(l.trous, l.id).toHaveLength(8); expect(l.ecrire, l.id).toHaveLength(5)
    for (const t of l.trous) { expect(t.phrase).toContain('___'); expect(comparer(t.reponses[0], t.reponses)).toBe('juste') }
  }
})
test('comparaison : casse, espaces, accents, ñ', () => {
  expect(comparer(' Hablé ', ['hablé'])).toBe('juste')
  expect(comparer('hable', ['hablé'])).toBe('accent')
  expect(comparer('hablo', ['hablé'])).toBe('faux')
  expect(comparer('es/está', ['es / está'])).toBe('juste')
  expect(comparer('ano', ['año'])).toBe('faux')
})
test('progression et consigne', () => {
  expect(prochaine([])!.id).toBe('passe-reguliers')
  expect(prochaine(['passe-reguliers'])!.id).toBe('passe-irreguliers')
  expect(prochaine(LECONS.map((l) => l.id))).toBeNull()
  expect(consigne(LECONS[0], ['a', 'b', 'c', 'd', 'e'])).toContain(`5. (${LECONS[0].ecrire[4]}) e`)
})
