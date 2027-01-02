import { expect, test } from 'vitest'
import { controler, RESERVE } from './controle'

test('tout le contenu passe le contrôle', () => expect(controler()).toEqual([]), 30_000)
test('le contrôle voit un exercice bancal', () => {
  const mauvais = { en: [...RESERVE.en, { fr: 'maison', mot: 'house', phrase: 'The house is a ___ house.', autres: [] }], es: [{ fr: 'x', mot: 'y', phrase: 'Sin hueco', autres: [] }] }
  const p = controler(mauvais).join('\n')
  expect(p).toContain('la phrase donne la réponse')
  expect(p).toContain('il faut un seul trou')
  expect(p).toContain('ponctuation finale manquante')
})
