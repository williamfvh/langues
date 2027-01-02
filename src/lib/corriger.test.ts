import { beforeEach, expect, test, vi } from 'vitest'
import { cartesCollees, corriger, corrigerTout, relire, sujets } from './corriger'
import { db, ecrire } from './db'
import { aVoir, enregistrerRevision } from './fsrs'
import { ajouterCartes } from './cartes'
import { contenu } from './journee'
import { SEANCES_ES } from './parcours'
import { exporter, restaurer, verifier } from './sauvegarde'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); vi.unstubAllGlobals() })
const carte = { fr: 'À Noël, je suis allé à Rennes.', phrase: 'Por Navidad ___ a Rennes.', reponse: 'fui', note: 'yo : fui' }
const rep = (cartes: unknown[] = [carte], n = 5) => JSON.stringify({ phrases: Array.from({ length: n }, (_, i) => ({ corrigee: 'Fui a Rennes.', erreurs: i ? [] : ['fue → fui : yo'] })), bilan: 'Fui.', cartes })
const poser = (x = {}) => db.textes.add({ id: 't', lecon: 'passe-irreguliers', ts: 1, phrases: ['a', 'b', 'c', 'd', 'e'], attend: true, ...x })
const reseau = (status: number, contenu = rep()) => { const f = vi.fn(async (..._: any[]) => new Response(JSON.stringify({ choices: [{ message: { content: contenu } }] }), { status })); vi.stubGlobal('fetch', f); return f }

test('chaque séance écrite a ses consignes', () => {
  for (const s of SEANCES_ES.filter((x) => x.type !== 'ecoute')) expect(sujets({ id: '', lecon: s.id, ts: 0, phrases: [] })?.demandes.length).toBe(s.type === 'regle' ? 5 : 1)
})
test('sans clé, rien ne part', async () => {
  const f = reseau(200); await poser(); await corrigerTout()
  expect(f).not.toHaveBeenCalled(); expect((await db.textes.get('t'))!.attend).toBe(true)
})
test('correction reçue : gardée, et l’erreur devient une carte, une seule fois', async () => {
  const f = reseau(200); await ecrire('cleCorrection', 'k'); await poser(); await Promise.all([corrigerTout(), corrigerTout()])
  const t = (await db.textes.get('t'))!
  expect(f).toHaveBeenCalledTimes(1); expect(t.correction!.cartes).toBe(1); expect(t.attend).toBe(false)
  expect(JSON.parse(f.mock.calls[0][1].body).messages[1].content).toContain('samedi dernier')
  await corrigerTout(); expect(f).toHaveBeenCalledTimes(1)
  await corriger('t'); expect(await db.cartes.count()).toBe(1)
})
test('panne : message, puis nouvel essai ; après 3 échecs, l’app s’arrête', async () => {
  await ecrire('cleCorrection', 'k'); await poser()
  vi.stubGlobal('fetch', async () => { throw new TypeError() }); for (let i = 0; i < 5; i++) await corrigerTout()
  expect((await db.textes.get('t'))!).toMatchObject({ attend: true, essais: 0 })
  const f = reseau(500); for (let i = 0; i < 5; i++) await corrigerTout()
  expect(f).toHaveBeenCalledTimes(3)
  reseau(200); await corriger('t'); expect((await db.textes.get('t'))!.correction).toBeTruthy()
})
test('réponse bancale : correction refusée, mauvaises cartes écartées', () => {
  expect(() => relire('pas du json', 5)).toThrow(); expect(() => relire(rep([], 4), 5)).toThrow()
  expect(relire(rep([carte, { ...carte, phrase: 'Fui a Rennes y ___.' }, { ...carte, phrase: 'sin hueco' }, { ...carte, reponse: '' }, null]), 5).cartes).toHaveLength(1)
  expect(relire(rep([{ ...carte, fr: '<img src=x>' }]), 5).cartes[0].recto).toContain('&lt;img')
  const juste = JSON.parse(rep()); juste.phrases[0].erreurs = []
  expect(relire(JSON.stringify(juste), 5).cartes).toHaveLength(0)
})
test('cartes collées depuis Claude', () => {
  const l = cartesCollees('Voici tes cartes :\n```\n« Je suis heureux de te voir. » Estoy feliz ___ verte.\tde\tEstar feliz de + infinitif.\n```\n')
  expect(l).toEqual([{ recto: 'Je suis heureux de te voir.<br><i>Estoy feliz ___ verte.</i>', verso: 'de', note: 'Estar feliz de + infinitif.' }])
})
test('la clé ne part pas dans la sauvegarde, et survit à un import', async () => {
  reseau(200); await ecrire('cleCorrection', 'secret'); await poser(); await corrigerTout()
  const brut = JSON.stringify(await exporter()); expect(brut).not.toContain('secret')
  await restaurer(verifier(brut)); expect((await db.reglages.get('cleCorrection'))!.valeur).toBe('secret')
  expect((await db.textes.get('t'))!.correction).toBeTruthy()
})
test('les nouvelles cartes arrivent même avec beaucoup de révisions', async () => {
  const hier = new Date(2027, 0, 4, 9).getTime(), auj = new Date(2027, 0, 5, 9).getTime()
  const mots = (p: string, n: number) => Array.from({ length: n }, (_, i) => ({ recto: p + i, verso: 'x', note: '' }))
  await ajouterCartes('en', mots('vieux', 10)); for (const c of await db.cartes.toArray()) await enregistrerRevision(c, 2, hier)
  await ajouterCartes('en', mots('neuf', 5))
  const file = aVoir(await db.cartes.toArray(), await db.revisions.toArray(), 'en', auj)
  expect(file).toHaveLength(15); expect(new Set(file).size).toBe(15)
  expect(file.slice(0, 12).filter((c) => !c.fsrs.reps)).toHaveLength(4)
  // Une par une, comme à l'écran
  let n = 0; for (let i = 0; i < 12; i++) { const c = aVoir(await db.cartes.toArray(), await db.revisions.toArray(), 'en', auj)[0]; n += Number(!c.fsrs.reps); await enregistrerRevision(c, 3, auj) }
  expect(n).toBe(4); expect(contenu(12, 4)).toBe('12 cartes : 4 nouvelles, 8 déjà vues')
})
