import { expect, test } from 'vitest'
import { alerte, bilanSemaine, conseiller, semainesVides } from './conseil'
import { ajouter, ecart, lundi } from './dates'
import type { Langue, Seance, TypeSeance } from './db'

let n = 0
const s = (jour: string, langue: Langue, type: TypeSeance, minutes = 20): Seance => ({ id: String(n++), jour, ts: 0, langue, type, minutes, detail: '' })
const depart = [s('2026-12-13', 'en', 'libre', 0), s('2026-12-13', 'es', 'libre', 0)]
const base = { dues: { en: 0, es: 0 }, lecon: '', anglais: 'Séance 1', testCetteSemaine: false }

test('dates locales, y compris au passage à l’heure d’été', () => {
  expect(ecart('2026-12-30', '2027-04-01')).toBe(92)
  expect(ajouter('2027-03-27', 2)).toBe('2027-03-29')
  expect(lundi('2027-01-03')).toBe('2026-12-28')
})
test('semaines vides : les cartes seules ne comptent pas', () => {
  expect(semainesVides(depart, 'en', '2026-12-30')).toBe(2)
  expect(semainesVides([...depart, s('2026-12-22', 'en', 'cartes')], 'en', '2026-12-30')).toBe(2)
  expect(semainesVides([...depart, s('2026-12-22', 'en', 'written')], 'en', '2026-12-30')).toBe(0)
  expect(semainesVides([], 'en', '2026-12-30')).toBe(0)
})
test('l’alerte propose l’anglais, puis l’espagnol, puis disparaît', () => {
  expect(conseiller({ ...base, jour: '2026-12-30', seances: depart }).lien).toBe('#/anglais/seance')
  const un = [...depart, s('2026-12-30', 'en', 'written')]
  expect(alerte(un, '2026-12-30')!.langues).toEqual(['es'])
  expect(conseiller({ ...base, jour: '2026-12-30', seances: un }).lien).toBe('#/espagnol/seance')
  expect(alerte([...un, s('2026-12-30', 'es', 'espagnol')], '2026-12-30')).toBeNull()
})
test('semaine normale : langue en retard, cartes après la séance, puis fini', () => {
  const ok = [s('2027-01-05', 'en', 'written'), s('2027-01-05', 'es', 'espagnol')]
  expect(conseiller({ ...base, jour: '2027-01-11', seances: ok }).lien).toBe('#/anglais/seance')
  const mardi = [...ok, s('2027-01-11', 'en', 'written', 45)]
  expect(conseiller({ ...base, jour: '2027-01-12', seances: mardi }).lien).toBe('#/espagnol/seance')
  expect(conseiller({ ...base, jour: '2027-01-11', seances: mardi, dues: { en: 2, es: 5 } }).lien).toBe('#/cartes/revision/es')
  expect(conseiller({ ...base, jour: '2027-01-11', seances: mardi }).lien).toBeNull()
  expect(bilanSemaine(mardi, 'en', '2027-01-12')).toEqual({ nombre: 1, minutes: 45 })
})
test('semaine de test blanc et parcours terminé', () => {
  const ok = [s('2027-03-02', 'en', 'written'), s('2027-03-02', 'es', 'espagnol')]
  expect(conseiller({ ...base, jour: '2027-03-08', seances: ok }).lien).toBe('#/progres/tests')
  expect(conseiller({ ...base, anglais: null, jour: '2027-02-08', seances: [s('2027-02-02', 'en', 'libre'), s('2027-02-02', 'es', 'espagnol')] }).lien).toBe('#/anglais/entrainement/20')
})
