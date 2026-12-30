import { expect, test } from 'vitest'
import type { Reponse } from './db'
import { comparer, LECONS } from './espagnol'
import { cleBloc, DIALOGUES, EXPOSES, LECTURES, melanger, prochainBloc, prochaineEs, questionsMelange, reglesVues, SEANCES_EN, SEANCES_ES, STRUCTURE, SUITES } from './parcours'
import { decouper, QUESTIONS, REGLES } from './written'

test('anglais : chaque bloc trouve son contenu, en quantité suffisante', () => {
  expect(SEANCES_EN).toHaveLength(12)
  for (const s of SEANCES_EN) for (const b of s.blocs) {
    if (b.type === 'written') expect((b.regle ? QUESTIONS.filter((q) => q.regle === b.regle) : questionsMelange(s.id)).length, s.id).toBeGreaterThanOrEqual(b.n!)
    if (b.type === 'structure') expect(STRUCTURE.filter((q) => !b.regle || q.regle === b.regle).length, s.id).toBeGreaterThanOrEqual(b.n!)
    if (b.type === 'ecoute') expect(DIALOGUES.slice(b.debut! - 1, b.debut! - 1 + b.n!)).toHaveLength(b.n!)
    if (b.type === 'expose') expect(EXPOSES.some((x) => x.id === b.id)).toBe(true)
    if (b.type === 'lecture') expect(LECTURES.some((x) => x.id === b.id)).toBe(true)
  }
  expect(reglesVues('en-03')).toEqual(['accord', 'nombre'])
})
test('QCM : 4 choix différents, règles connues, une seule lacune', () => {
  const lots = [...STRUCTURE, ...DIALOGUES, ...EXPOSES.flatMap((x) => x.questions), ...LECTURES.flatMap((x) => x.questions)]
  for (const q of lots) { expect(new Set(q.choix).size).toBe(4); expect(q.explication.length).toBeGreaterThan(10) }
  for (const q of STRUCTURE) { expect(q.phrase.split('___')).toHaveLength(2); expect(REGLES[q.regle]).toBeTruthy() }
  for (const q of QUESTIONS) expect(new Set(decouper(q.phrase).filter((m) => m.lettre).map((m) => m.texte)).size, q.id).toBeGreaterThanOrEqual(3)
  for (const l of LECTURES) for (const m of l.mots) expect(m[2]).toContain('___')
})
test('progression : blocs et séances dans l’ordre, compatible avec la version 1', () => {
  expect(prochainBloc([])).toMatchObject({ index: 0, seance: { id: 'en-01' } })
  expect(prochainBloc([cleBloc(SEANCES_EN[0], 0)])).toMatchObject({ index: 1, seance: { id: 'en-01' } })
  expect(prochainBloc(SEANCES_EN.flatMap((s) => s.blocs.map((_, i) => cleBloc(s, i))))).toBeNull()
  expect(SEANCES_ES).toHaveLength(48)
  expect(prochaineEs(['passe-reguliers'])!.id).toBe('passe-reguliers-ecoute')
})
test('espagnol : textes, mots et trous complets', () => {
  for (const l of LECONS) {
    const s = SUITES[l.id]
    expect(s.mots, l.id).toHaveLength(10); expect(s.trous, l.id).toHaveLength(5); expect(s.questions, l.id).toHaveLength(3)
    for (const q of s.questions) expect(new Set(q.choix).size).toBe(3)
    for (const m of s.mots) { expect(m.phrase.split('___'), m.es).toHaveLength(2); expect(m.phrase.toLowerCase().includes(m.es.toLowerCase()), m.phrase).toBe(false) }
    for (const t of s.trous) { expect(t.phrase).toContain('___'); expect(comparer(t.reponses[0], t.reponses)).toBe('juste') }
  }
})
test('mélange : toutes les leçons vues, erreurs d’abord, jamais les suivantes', () => {
  const m = melanger(LECONS[3], [])
  expect(m).toHaveLength(12); expect(new Set(m.map((t) => t.cle)).size).toBe(12)
  expect(new Set(m.map((t) => t.regle))).toEqual(new Set(LECONS.slice(0, 4).map((l) => `es-${l.id}`)))
  const rate: Reponse = { id: 'x', question: `es:${LECONS[0].id}:a7`, regle: '', juste: false, ms: 0, ts: 1 }
  expect(melanger(LECONS[11], [rate]).map((t) => t.cle)).toContain(rate.question)
  expect(melanger(LECONS[0], [])).toHaveLength(12)
})
