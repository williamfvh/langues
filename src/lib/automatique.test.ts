// @ts-nocheck : les deux scripts testés ici sont en JavaScript simple.
import { createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { beforeEach, expect, test } from 'vitest'
import { dus, fenetre, requete } from '../../outils/rappel.mjs'
import { db, ecrire, lire } from './db'
import { planifier, ratees, RDV_TEST, trouDe } from './journee'
import { coder, moments, recoder } from './rappels'
import { parCompetence } from './score'
import { TRADUCTIONS, verifierPhrase } from './traduire'
import { QUESTIONS } from './written'
import { lireFaits, pretes } from './enonces'
import { STRUCTURE } from './parcours'
import { ajouterCartes, lireTxt } from './cartes'
import { carteChoix, carteEcrit, carteTrou, combien, mettreAJour, remplacer, renouveler } from './renouveler'
import { aVoir, enregistrerRevision } from './fsrs'
import { jour } from './dates'

const ecrireMessage = new Function('self', `${readFileSync('public/rappel-sw.js', 'utf8')}; return ecrireMessage`)({ addEventListener() {} })
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

test('les mots nouveaux arrivent une fois par jour, et pas quand il y en a déjà assez', async () => {
  await ecrire('amorce-es', true); await ecrire('amorce-en', true)
  await renouveler('2027-01-04'); await renouveler('2027-01-04')
  expect(await db.cartes.where('langue').equals('es').count()).toBe(5)
  await renouveler('2027-01-05')
  expect(await db.cartes.where('langue').equals('es').count()).toBe(5) // 5 cartes neuves attendent encore
  await db.cartes.clear(); await renouveler('2027-01-06')
  const l = await db.cartes.where('langue').equals('es').toArray()
  expect(l).toHaveLength(5)
  expect((await lire('donnes-es', [])).length).toBe(10) // supprimées : on passe aux suivantes
})
test('le rythme ralentit quand beaucoup de cartes sont ratées', () => {
  const rev = (note) => Array.from({ length: 20 }, (_, i) => ({ note, nouvelle: false, ts: i }))
  expect(combien({ neuves: 0, aVoir: 3, revisions: rev(3) })).toBe(5)
  expect(combien({ neuves: 0, aVoir: 3, revisions: rev(1) })).toBe(2)
  expect(combien({ neuves: 0, aVoir: 31, revisions: [] })).toBe(0)
})
test('une erreur devient une carte, une seule fois', async () => {
  const t = trouDe('es:estar:a0')
  await carteTrou(t); await carteTrou(t)
  expect((await db.cartes.toArray()).map((c) => c.verso)).toEqual(['está'])
})
test('les erreurs ne reviennent que le lendemain, et disparaissent une fois réussies', () => {
  const r = (question, juste, ts) => ({ question, juste, ts: +new Date(ts) })
  const l = [r('accord-01', false, '2027-01-04T10:00'), r('accord-02', false, '2027-01-05T10:00'), r('es:ser:a1', false, '2027-01-03T10:00'), r('accord-03', false, '2027-01-02T10:00'), r('accord-03', true, '2027-01-03T10:00'), r('es:ser:m1', false, '2027-01-03T10:00')]
  expect(ratees(l, '2027-01-05')).toEqual({ en: ['accord-01'], es: ['es:ser:a1'] })
})

const base = { jour: '2027-01-06', seances: [], dues: { en: 20, es: 3 }, vues: { en: 0, es: 0 }, conseil: { titre: "Séance d'espagnol, 20 min", detail: 'x', lien: '#/espagnol/seance' }, reste: false, ratees: { en: 5, es: 2 }, erreursFaites: [], tests: [], rdvTest: RDV_TEST, assezVu: true }
test('la journée : cartes, séance, autres cartes, erreurs', () => {
  expect(planifier(base).map((e) => e.id)).toEqual(['cartes-es', 'seance-es', 'cartes-en', 'erreurs-en'])
  expect(planifier(base)[2].detail).toBe('12 cartes')
})
test('une séance faite est cochée et la journée peut se finir', () => {
  const p = planifier({ ...base, dues: { en: 0, es: 0 }, vues: { en: 0, es: 3 }, ratees: { en: 0, es: 0 }, seances: [{ langue: 'es', jour: '2027-01-06', ts: 1, type: 'espagnol', minutes: 18, detail: 'ok' }], conseil: { titre: 'Fini', detail: '', lien: null } })
  expect(p.map((e) => [e.id, e.fait])).toEqual([['cartes-es', true], ['seance-es', true]])
})
test('le contrôle arrive le jour choisi, une fois par semaine', () => {
  const ids = (x) => planifier({ ...base, ...x }).map((e) => e.id)
  expect(ids({ jour: '2027-01-09' })).not.toContain('controle')
  expect(ids({ jour: '2027-01-10' })).toContain('controle')
  expect(ids({ jour: '2027-01-10', tests: [{ jour: '2027-01-08', en: [1, 8], es: [1, 8] }] })).not.toContain('controle')
})

const c = { en: { jours: [5], heure: '10:00' }, es: { jours: [0, 2], heure: '18:30' } }
test('moments de la semaine : rappel quotidien, relance, contrôle', () => {
  const m = moments(c, { jour: 6, heure: '17:00' })
  expect(m).toContain('0 18:30'); expect(m).toContain('0 20:30'); expect(m).toContain('1 18:30'); expect(m).toContain('5 12:00'); expect(m).toContain('6 17:00')
})
test('le texte de la notification suit ce qui est fait', () => {
  const e = (d, seances = [], x = {}) => ecrireMessage({ maintenant: +new Date(d), creneaux: c, seances, dues: { en: 0, es: 4 }, test: { jour: 6, heure: '17:00' }, testFait: false, ...x })
  const s = (jour, langue = 'es') => ({ jour, langue, type: 'espagnol', minutes: 20 })
  expect(e('2027-01-04T18:30').title).toBe("C'est l'heure : séance d'espagnol")
  expect(e('2027-01-04T20:30').title).toContain("n'est pas faite")
  expect(e('2027-01-04T20:30', [s('2027-01-04')]).title).toBe("4 cartes d'espagnol à revoir")
  expect(e('2027-01-05T18:30').title).toBe("Hier, pas de séance d'espagnol")
  expect(e('2027-01-05T18:30', [s('2027-01-04')], { dues: { en: 0, es: 0 } }).calme).toBe(true)
  expect(e('2027-01-10T17:00').lien).toBe('#/controle')
  expect(e('2027-01-11T18:30', [s('2027-01-04')]).body).toContain('7 jours')
})
test('envoi : heure locale, changement d’heure, ni trou ni doublon', () => {
  const T = Date.parse
  expect(dus(['0 18:30'], 'Europe/Paris', T('2027-01-04T17:20Z'), T('2027-01-04T17:40Z'))).toEqual([T('2027-01-04T17:30Z')])
  expect(dus(['0 18:30'], 'Europe/Paris', T('2027-07-05T16:20Z'), T('2027-07-05T16:40Z'))).toEqual([T('2027-07-05T16:30Z')])
  // Passages irréguliers sur une journée : chaque moment part exactement une fois.
  let prec = T('2027-01-04T05:07Z'); const envoyes = []
  for (const m of [23, 41, 20, 55, 19, 20, 88, 25, 20, 31, 20, 60, 20, 45, 20, 20, 70, 20, 22, 20, 35, 40, 30, 20, 20, 25, 45]) { const now = prec + m * 60_000; envoyes.push(...dus(['0 08:00', '0 12:15', '0 18:30', '0 20:30'], 'Europe/Paris', ...fenetre(now, prec))); prec = now }
  expect(envoyes.map((t) => new Date(t).toISOString().slice(11, 16))).toEqual(['07:00', '11:15', '17:30', '19:30'])
})
test('la signature envoyée au service de notification est valide', async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const jwk = await crypto.subtle.exportKey('jwk', k.privateKey)
  const [url, r] = requete({ e: 'https://push.example/abc', p: 'PUB', d: jwk.d, x: jwk.x, y: jwk.y })
  const [h, b, s] = r.headers.authorization.match(/t=([^,]+)/)[1].split('.')
  expect(JSON.parse(Buffer.from(b, 'base64url').toString()).aud).toBe('https://push.example')
  expect(verify('sha256', Buffer.from(`${h}.${b}`), { key: createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))).toBe(true)
  expect(url).toBe('https://push.example/abc')
  const a = { code: coder({ e: 'x', m: ['0 18:00'] }), moments: ['0 18:00'], depuis: 0 }
  expect(JSON.parse(atob(recoder(a, ['1 19:00']).code))).toEqual({ e: 'x', m: ['1 19:00'] })
})

test('traduction : ponctuation ignorée, accents signalés, variantes acceptées', () => {
  const p = TRADUCTIONS.find((x) => x.fr.startsWith('Tu as déjà'))
  expect(verifierPhrase('has comido ya', p)).toBe('juste')
  expect(verifierPhrase('Ya has comido?', p)).toBe('juste')
  expect(verifierPhrase('la sopa esta fria', TRADUCTIONS.find((x) => x.es === 'La sopa está fría.'))).toBe('accent')
  expect(verifierPhrase('ya comiste', p)).toBe('faux')
})
test('compétences : pas de taux sous 10 réponses, tendance sur 40', () => {
  const r = (regle, n, justes, ts) => Array.from({ length: n }, (_, i) => ({ regle, juste: i < justes, ts: ts + i }))
  const c = parCompetence([...r('accord', 40, 20, 0), ...r('forme', 40, 30, 1000), ...r('ecoute', 9, 9, 0), ...r('es-ser', 12, 6, 0)])
  expect(c.find((x) => x.id === 'S')).toMatchObject({ taux: 0.75, ecart: 25 })
  expect(c.find((x) => x.id === 'L').taux).toBe(null)
  expect(c.find((x) => x.id === 'g').taux).toBe(0.5)
})

test('un mot déjà connu est remplacé tout de suite, 30 par jour au plus', async () => {
  const j = jour()
  await ecrire('amorce-en', true); await ecrire('amorce-es', true); await renouveler(j)
  const file = async () => aVoir(await db.cartes.toArray(), await db.revisions.toArray(), 'en').filter((c) => !c.fsrs.reps)
  let vus = 0
  for (let c; (c = (await file())[0]) && vus < 100; vus++) { await enregistrerRevision(c, 4); await remplacer('en', j) }
  expect(vus).toBe(35) // les 5 du jour + 30 remplaçants
  expect(new Set((await db.cartes.where('langue').equals('en').toArray()).map((c) => c.recto)).size).toBe(35)
})
test('un mot pas connu ne fait pas venir de remplaçant', async () => {
  const j = jour()
  await ecrire('amorce-en', true); await ecrire('amorce-es', true); await renouveler(j)
  const neuves = async () => aVoir(await db.cartes.toArray(), await db.revisions.toArray(), 'es').filter((c) => !c.fsrs.reps)
  for (let c; (c = (await neuves())[0]);) await enregistrerRevision(c, 3)
  expect(await db.cartes.where('langue').equals('es').count()).toBe(5)
})

test("« Trouve l'erreur » : rien ne désigne la faute, et les anciennes cartes sont refaites sans perdre la progression", async () => {
  await carteEcrit(QUESTIONS[0])
  const bon = (await db.cartes.toArray())[0].recto
  expect(bon.split('<u>')).toHaveLength(5)
  await db.cartes.clear()
  const vieux = QUESTIONS.map((q) => ({ recto: `Trouve l'erreur :<br><i>${q.phrase.replace(/\[([^\]]+)\]/g, ((n) => (_, t) => ('ABCD'[n++] === q.erreur ? `<u>${t}</u>` : t))(0)).replace(/&/g, '&amp;')}</i>`, verso: 'x', note: '' }))
  vieux.push({ recto: "Trouve l'erreur :<br><i>Penguins swim very <u>efficient</u>.</i>", verso: 'x', note: '' }, { recto: "Trouve l'erreur :<br><i>My own <u>card</u>.</i>", verso: 'x', note: '' })
  await ajouterCartes('en', vieux)
  await enregistrerRevision((await db.cartes.toArray())[0], 3)
  const avant = new Map((await db.cartes.toArray()).map((c) => [c.id, c]))
  await mettreAJour(); await mettreAJour()
  const apres = await db.cartes.toArray()
  expect(apres).toHaveLength(avant.size)
  for (const c of apres) { expect(c.recto.split('<u>').length).toBe(c.recto.includes('My own') ? 1 : 5); expect({ ...c, recto: '', apres: undefined }).toEqual({ ...avant.get(c.id), recto: '' }) }
  for (const q of QUESTIONS) await carteEcrit(q)
  expect(await db.cartes.count()).toBe(avant.size) // pas de doublon
})
test('« Complète » : les anciennes cartes montrent les choix ou la consigne, sans doublon', async () => {
  const q = STRUCTURE.find((x) => x.id === 'structure-20'), t = trouDe('es:estar:a0')
  await ajouterCartes('en', [{ recto: `Complète :<br><i>${q.phrase}</i>`, verso: q.choix[0], note: '' }, { recto: 'Complète :<br><i>The more a muscle is exercised, ___.</i>', verso: 'x', note: '' }])
  await ajouterCartes('es', [{ recto: `<i>${t.trou.phrase}</i>`, verso: 'está', note: '' }])
  await mettreAJour(); await carteChoix(q); await carteTrou(t)
  const l = await db.cartes.toArray()
  expect(l).toHaveLength(3)
  expect(l.filter((c) => c.langue === 'en').every((c) => c.recto.split('<li>').length === 5)).toBe(true)
  expect(l.find((c) => c.langue === 'es').recto).toContain('Ser ou estar ?')
})
test('une carte de grammaire attend sa leçon, pas le vocabulaire', async () => {
  await renouveler('2027-01-04')
  const vues = async () => pretes(await db.cartes.toArray(), await lireFaits())
  expect((await vues()).some((c) => /Trouve l'erreur|Choisis|SER ou ESTAR|Passé simple/.test(c.recto))).toBe(false)
  expect((await vues()).filter((c) => c.langue === 'es').length).toBeGreaterThan(10)
  await ecrire('leconsAcquises', ['ser', 'ser-ecoute', 'estar'])
  expect((await vues()).filter((c) => c.recto.includes('SER ou ESTAR'))).toHaveLength(3)
  await ecrire('blocsAnglais', ['en-01/0'])
  expect((await vues()).filter((c) => c.recto.includes("Trouve l'erreur"))).toHaveLength(1)
  const r = [{ question: 'accord-01', juste: false, ts: 1 }, { question: 'structure-20', juste: false, ts: 1 }, { question: 'es:estar:a1', juste: false, ts: 1 }, { question: 'es:por-para:a1', juste: false, ts: 1 }]
  expect(ratees(r, '2027-01-05', await lireFaits())).toEqual({ en: ['accord-01'], es: ['es:estar:a1'] })
})
