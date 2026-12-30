import { beforeEach, expect, test } from 'vitest'
import en from '../data/toefl-itp-diagnostic.txt?raw'
import es from '../data/espagnol-diagnostic.txt?raw'
import { afficher, ajouterCartes, formules, langueDuFichier, lireTxt, nettoyer } from './cartes'
import { db } from './db'
import { apercu, aVoir, enregistrerRevision, noter } from './fsrs'
import { exporter, restaurer, verifier } from './sauvegarde'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })
const J = 86_400_000

test('import : 12 et 27 cartes, trois champs, accents intacts', () => {
  const a = lireTxt(en), b = lireTxt(es)
  expect([a.cartes.length, b.cartes.length, a.ignorees, b.ignorees]).toEqual([12, 27, 0, 0])
  expect(b.cartes[1]).toEqual({ recto: 'Se lever<br><i>Mañana tengo que ___ a las siete.</i>', verso: 'levantarse → levantarme', note: 'Mañana tengo que <b>levantarme</b> a las siete.' })
  for (const c of [...a.cartes, ...b.cartes]) { expect(c.note).not.toBe(''); expect(nettoyer(c.recto + c.verso + c.note)).toBe(c.recto + c.verso + c.note) }
  expect([langueDuFichier('toefl-itp-diagnostic.txt'), langueDuFichier('espagnol-diagnostic (1).txt'), langueDuFichier('x.txt')]).toEqual(['en', 'es', null])
})
test('import : CRLF, BOM, guillemets, lignes incomplètes, HTML désactivé', () => {
  expect(lireTxt('\uFEFF#separator:tab\r\n#html:true\r\na\tb\tc\r\n\r\nseul\r\n')).toEqual({ cartes: [{ recto: 'a', verso: 'b', note: 'c' }], ignorees: 1 })
  expect(lireTxt('"dit ""oui""\nligne 2"\tb').cartes[0]).toEqual({ recto: 'dit "oui"<br>ligne 2', verso: 'b', note: '' })
  expect(lireTxt('"hola" dice\tb\nc\td').cartes).toHaveLength(2)
  expect(lireTxt('#html:false\na<b\tc').cartes[0].recto).toBe('a&lt;b')
})
test('import deux fois : aucun doublon, progression gardée', async () => {
  const { cartes } = lireTxt(es)
  expect(await ajouterCartes('es', cartes)).toEqual({ ajoutees: 27, doublons: 0 })
  await enregistrerRevision((await db.cartes.toArray())[0], 3)
  expect(await ajouterCartes('es', cartes)).toEqual({ ajoutees: 0, doublons: 27 })
  expect((await db.cartes.toArray()).filter((c) => c.fsrs.reps === 1)).toHaveLength(1)
})
test('le HTML dangereux est retiré', () => {
  const s = nettoyer('<b onclick="x()">ok</b><script>x()</script><img src=x onerror=x()><a href="javascript:x()">l</a><u style="position:fixed">u</u>')
  expect(s).toBe('<b>ok</b>l<u>u</u>')
})
test('formules LaTeX lisibles', () => {
  expect(formules('\\(\\frac{25 \\times 60}{40} = 37{,}5\\) s')).toBe('25 × 60 / 40 = 37,5 s')
  expect(formules('\\(\\frac{(L+S+R)\\times 10}{3}\\)')).toBe('(L+S+R) × 10 / 3')
  expect(lireTxt(en).cartes.map((c) => afficher(c.recto + c.verso + c.note).__html).join('')).not.toMatch(/\\|\{/)
})
test('révision espacée : ordre des délais, allongement, oubli', async () => {
  await ajouterCartes('en', [{ recto: 'a', verso: 'b', note: '' }])
  let e = (await db.cartes.toArray())[0].fsrs
  const t0 = e.dueAt, p = await apercu(e, t0)
  expect(p[1].dueAt).toBeLessThan(p[2].dueAt); expect(p[2].dueAt).toBeLessThan(p[3].dueAt); expect(p[3].dueAt).toBeLessThan(p[4].dueAt)
  let avant = 0
  for (let i = 0; i < 4; i++) { e = await noter(e, 3, e.dueAt); const d = e.dueAt - e.lastReviewAt!; expect(d).toBeGreaterThan(avant); avant = d }
  expect(avant).toBeLessThanOrEqual(366 * J)
  const oubli = await noter(e, 1, e.dueAt)
  expect(oubli.dueAt - oubli.lastReviewAt!).toBeLessThan(avant / 10); expect(oubli.lapses).toBe(1)
})
test('file : 10 nouvelles par jour, carte notée absente puis de retour', async () => {
  await ajouterCartes('es', lireTxt(es).cartes)
  const matin = new Date(2027, 0, 5, 9).getTime()
  const file = async (t: number) => aVoir(await db.cartes.toArray(), await db.revisions.toArray(), 'es', t)
  expect(await file(matin)).toHaveLength(10)
  const c = (await file(matin))[0]
  await enregistrerRevision(c, 3, matin)
  expect(await file(matin)).toHaveLength(9)
  const due = (await db.cartes.get(c.id))!.fsrs.dueAt
  expect((await file(due)).map((x) => x.id)).toContain(c.id)
  expect((await file(due - 2 * J)).map((x) => x.id)).not.toContain(c.id)
  const r = (await file(matin))[0]
  await enregistrerRevision(r, 1, matin)
  expect((await file(matin)).at(-1)!.id).toBe(r.id) // ratée : revient à la fin
  expect((await file(matin + 90_000))[0].id).toBe(r.id) // puis en premier après 1 min
})
test('sauvegarde : aller-retour identique, fichier abîmé refusé', async () => {
  await ajouterCartes('es', lireTxt(es).cartes)
  await enregistrerRevision((await db.cartes.toArray())[0], 3)
  const s = await exporter(), brut = JSON.stringify(s)
  await db.cartes.clear()
  await restaurer(verifier(brut))
  expect((await exporter()).donnees).toEqual(s.donnees)
  expect(() => verifier('{')).toThrow(); expect(() => verifier('{"app":"autre"}')).toThrow()
  const casse = JSON.parse(brut); casse.donnees.cartes[0].fsrs.dueAt = null
  expect(() => verifier(JSON.stringify(casse))).toThrow(/cartes/)
  await noter((await db.cartes.toArray()).find((c) => c.fsrs.reps)!.fsrs, 3)
})
