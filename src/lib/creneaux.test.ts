import { expect, test } from 'vitest'
import { conseiller } from './conseil'
import { calendrier, creneauxValides, prochain, SANS_CRENEAU, type Creneaux } from './creneaux'
import type { Seance } from './db'

const c: Creneaux = { en: { jours: [5], heure: '10:00' }, es: { jours: [0, 2, 4], heure: '18:30' } }
const fait = (jour: string, langue: 'en' | 'es'): Seance => ({ id: jour + langue, jour, ts: 0, langue, type: 'libre', minutes: 20, detail: '' })

test('prochaine séance prévue', () => {
  expect(prochain(c, [], '2027-01-04')).toEqual({ langue: 'es', jour: '2027-01-04', heure: '18:30' })
  expect(prochain(c, [fait('2027-01-04', 'es')], '2027-01-04')!.jour).toBe('2027-01-06')
  expect(prochain(c, [fait('2027-01-04', 'en')], '2027-01-04')!.jour).toBe('2027-01-04')
  expect(prochain(c, [], '2027-01-09')!.langue).toBe('en')
  expect(prochain(SANS_CRENEAU, [], '2027-01-04')).toBeNull()
  const unJour: Creneaux = { ...SANS_CRENEAU, en: { jours: [0], heure: '09:00' } }
  expect(prochain(unJour, [fait('2027-01-04', 'en')], '2027-01-04')!.jour).toBe('2027-01-11')
})
test('le jour prévu décide de la langue', () => {
  const base = { jour: '2027-01-05', seances: [fait('2026-12-29', 'en'), fait('2026-12-29', 'es')], dues: { en: 0, es: 0 }, lecon: '', anglais: 'x', testCetteSemaine: false }
  expect(conseiller(base).lien).toBe('#/anglais/seance')
  expect(conseiller({ ...base, prevu: 'es' }).lien).toBe('#/espagnol/seance')
})
test('calendrier et validation', () => {
  const t = calendrier(c, '2027-01-05')
  expect(t).toContain('DTSTART:20270106T183000\r\n'); expect(t).toContain('BYDAY=MO,WE,FR'); expect(t).toContain('DTSTART:20270109T100000')
  expect(t.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(creneauxValides(c)).toBe(true); expect(creneauxValides({ en: c.en })).toBe(false); expect(creneauxValides({ ...c, es: { jours: [9], heure: '18:30' } })).toBe(false)
})
