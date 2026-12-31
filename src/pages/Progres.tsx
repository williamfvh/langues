import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { ajouter, ecart, jour, lisible, lundi } from '../lib/dates'
import { Affiche, SCENES, useEtapes } from '../lib/affiche'
import { db, lire, NOM, nouvelId, type Langue, type Reponse, type Seance, type TestBlanc } from '../lib/db'
import type { MiniTest } from '../lib/journee'
import type { TestCourt } from './TestBlanc'
import { DEPART, OBJECTIF, parCompetence, parRegle, SECTIONS, SOMME_VISEE, total, type Section } from '../lib/score'
import { titreRegle } from '../lib/parcours'
import { Barre, Entete, useDateToefl, useJour } from '../lib/ui'
import { REGLES } from '../lib/written'

const CLES = Object.keys(SECTIONS) as Section[]

export default function Progres({ cible }: { cible?: string }) {
  const seances = useLiveQuery(() => db.seances.toArray())
  const reponses = useLiveQuery(() => db.reponses.toArray())
  const tests = useLiveQuery(() => db.tests.orderBy('jour').toArray())
  const pret = !!(seances && reponses && tests)
  useEffect(() => { if (pret && cible) document.getElementById(cible)?.scrollIntoView() }, [pret, cible])
  if (!pret) return null
  const groupes = (['en', 'es'] as Langue[]).map((l) => ({ l, regles: parRegle(reponses.filter((r) => r.regle.startsWith('es-') === (l === 'es'))) })).filter((g) => g.regles.length)
  return (
    <>
      <Entete titre="Progrès" />
      <Temps seances={seances} />
      <Competences reponses={reponses} />
      <Priorites reponses={reponses} />
      <Memoire />
      <section><Courbe tests={tests} /></section>
      <Controles />
      <Courts />
      <section><details className="plus" id="tests" open={cible === 'tests' || undefined}><summary><h2>Tests blancs TOEFL</h2></summary><Tests tests={tests} /></details>
      <details className="plus"><summary><h2>Réussite par règle</h2></summary>
        {!groupes.length && <p className="doux">Fais une première séance pour voir tes taux.</p>}
        {groupes.map((g) => <div key={g.l} data-langue={g.l}>{groupes.length > 1 && <h3>{NOM[g.l]}</h3>}{g.regles.map((r) => (
          <div key={r.regle}>
            <div className="nb" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{REGLES[r.regle] ?? titreRegle(r.regle) ?? r.regle}</span><strong>{Math.round(r.taux * 100)} %</strong></div>
            <Barre valeur={r.taux} />
          </div>
        ))}</div>)}
        {groupes.length > 0 && <p className="doux">Sur tes 20 dernières réponses par règle, la plus faible en haut.</p>}
      </details>
      <details className="plus" id="noter" open={cible === 'noter' || undefined}><summary><h2>Noter une séance hors de l'app</h2></summary><Noter /></details>
      <details className="plus"><summary><h2>Journal</h2></summary>
        {[...seances].sort((a, b) => b.jour.localeCompare(a.jour) || b.ts - a.ts).map((s) => (
          <div className="ligne" key={s.id}>
            <div>{NOM[s.langue]} : {s.detail}<div className="doux nb">{lisible(s.jour)}{s.minutes ? `, ${s.minutes} min` : ''}</div></div>
            {s.type === 'libre' && s.minutes > 0 && <button className="lien" onClick={() => confirm('Supprimer cette séance du journal ?') && db.seances.delete(s.id)}>Supprimer</button>}
          </div>
        ))}
      </details></section>
      <Carnet />
    </>
  )
}

const heures = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`)

/** Barres empilées : 8 dernières semaines, ou 7 prochains jours. Toucher une barre donne le détail. */
function Barres({ donnees, nom, unite, defaut }: { donnees: { cle: string; court: string; long: string; en: number; es: number }[]; nom: string; unite: (n: number) => string; defaut: number }) {
  const [choisi, setChoisi] = useState(defaut)
  const max = Math.max(1, ...donnees.map((d) => d.en + d.es)), c = donnees[choisi]
  return (
    <div className="graphe">
      <p role="status" className="nb"><strong>{c.long}</strong> : {c.en + c.es ? `${unite(c.en + c.es)}, dont ${unite(c.es)} d'espagnol et ${unite(c.en)} d'anglais` : 'rien'}</p>
      <div className="barres" role="group" aria-label={nom}>{donnees.map((d, i) => (
        <button key={d.cle} aria-pressed={i === choisi} aria-label={`${d.long} : espagnol ${unite(d.es)}, anglais ${unite(d.en)}`} onClick={() => setChoisi(i)} onMouseEnter={() => setChoisi(i)}>
          <span className="colonne"><i data-langue="en" style={{ height: `${(d.en / max) * 100}%` }} /><i data-langue="es" style={{ height: `${(d.es / max) * 100}%` }} /></span><small>{d.court}</small></button>
      ))}</div>
      <p className="legende"><span><i data-langue="es" />Espagnol</span><span><i data-langue="en" />Anglais</span></p>
    </div>
  )
}

function Temps({ seances }: { seances: Seance[] }) {
  const j = useJour()
  const semaines = Array.from({ length: 8 }, (_, i) => {
    const l = ajouter(lundi(j), (i - 7) * 7), x = seances.filter((s) => lundi(s.jour) === l), m = (k: Langue) => x.filter((s) => s.langue === k).reduce((t, s) => t + s.minutes, 0)
    return { cle: l, court: i === 7 ? 'Auj.' : `${Number(l.slice(8))}/${Number(l.slice(5, 7))}`, long: i === 7 ? 'Cette semaine' : `Semaine du ${lisible(l, true)}`, en: m('en'), es: m('es') }
  })
  const tout = seances.reduce((t, s) => t + s.minutes, 0)
  return <section><h2>Ton temps<small>{heures(tout)} en tout</small></h2>
    {tout ? <Barres donnees={semaines} nom="Minutes par semaine" unite={heures} defaut={7} /> : <p className="doux">Ta première séance s'affichera ici.</p>}</section>
}

function Competences({ reponses }: { reponses: Reponse[] }) {
  const c = parCompetence(reponses)
  return <section><h2>Tes compétences</h2>
    <div className="competences">{(['en', 'es'] as Langue[]).map((l) => <div key={l} data-langue={l}><h3>{NOM[l]}</h3>{c.filter((x) => x.langue === l).map((x) => <div className="competence" key={x.id}>
      <span>{x.nom}</span><strong className="nb">{x.taux === null ? <small>dès 10 réponses</small> : `${Math.round(x.taux * 100)} %`}{!!x.ecart && <small> {x.ecart > 0 ? '+' : '−'}{Math.abs(x.ecart)}</small>}</strong>
      {x.taux !== null && <Barre valeur={x.taux} />}</div>)}</div>)}</div>
    <p className="doux">Réponses justes sur les 40 dernières. Le petit chiffre compare aux 40 d'avant.</p></section>
}

function Courts() {
  const l = useLiveQuery(() => lire<TestCourt[]>('testsCourts', []))
  if (!l?.length) return null
  const pc = ([a, b]: [number, number]) => `${Math.round((a / b) * 100)} %`
  return <section><h2>Tests blancs courts</h2><table><thead><tr><th>Date</th><th>Listening</th><th>Structure</th><th>Reading</th></tr></thead><tbody>{[...l].reverse().slice(0, 8).map((t, i) => <tr key={i}><td>{lisible(t.jour, true)}</td><td>{pc(t.L)}</td><td>{pc(t.S)}</td><td>{pc(t.R)}</td></tr>)}</tbody></table></section>
}

/** Les règles les moins sûres, avec de quoi les travailler tout de suite. */
function Priorites({ reponses }: { reponses: Reponse[] }) {
  const r = parRegle(reponses).filter((x) => x.sur >= 5), faibles = r.filter((x) => x.taux < 0.85).slice(0, 3), solides = r.filter((x) => x.taux >= 0.85)
  const nom = (k: string) => REGLES[k] ?? titreRegle(k) ?? k
  const lien = (k: string) => k.startsWith('es-') ? (['es-comprension', 'es-vocabulaire', 'es-traduction'].includes(k) ? '#/espagnol' : `#/espagnol/seance/${k.slice(3)}`) : ['ecoute', 'expose', 'lecture', 'reduite', 'relative'].includes(k) ? '#/anglais' : `#/anglais/entrainement/10/${k}`
  return (
    <section><h2>À travailler d'abord</h2>
      {!r.length && <p className="doux">Il faut 5 réponses sur une même règle pour juger. Fais encore une séance.</p>}
      {r.length > 0 && !faibles.length && <p>Rien d'inquiétant : toutes tes règles testées dépassent 85 %.</p>}
      {faibles.map((x) => <a className="priorite" key={x.regle} href={lien(x.regle)} data-langue={x.regle.startsWith('es-') ? 'es' : 'en'}>
        <span><b>{nom(x.regle)}</b><small className="nb">{Math.round(x.taux * x.sur)} justes sur tes {x.sur} dernières</small></span><strong className="nb">{Math.round(x.taux * 100)} %</strong></a>)}
      {solides.length > 0 && <p className="doux" style={{ marginTop: 12 }}>Solide : {solides.map((x) => nom(x.regle).toLowerCase()).join(', ')}.</p>}
    </section>
  )
}

function Memoire() {
  const j = useJour()
  const x = useLiveQuery(async () => ({ cartes: await db.cartes.toArray(), rev: await db.revisions.toArray() }))
  if (!x || !x.cartes.some((c) => c.fsrs.reps)) return null
  const vues = x.cartes.filter((c) => c.fsrs.reps), ancrees = vues.filter((c) => c.fsrs.stability >= 21).length
  const r = x.rev.filter((y) => !y.nouvelle && ecart(y.jour, j) <= 30), su = r.filter((y) => y.note > 1).length
  const jours = Array.from({ length: 7 }, (_, i) => {
    const d = ajouter(j, i), n = (l: Langue) => vues.filter((c) => { const q = jour(new Date(c.fsrs.dueAt)); return c.langue === l && (i ? q === d : q <= d) }).length
    return { cle: d, court: i ? lisible(d).slice(0, 3) : 'Auj.', long: i ? lisible(d)[0].toUpperCase() + lisible(d).slice(1) : "Aujourd'hui", en: n('en'), es: n('es') }
  })
  return (
    <section><h2>Ta mémoire</h2>
      <div className="deux nb"><div><b>{ancrees}</b><small> {ancrees > 1 ? 'cartes ancrées' : 'carte ancrée'} sur {vues.length} vues</small></div>
        <div>{r.length >= 10 ? <><b>{Math.round((su / r.length) * 100)} %</b><small> retrouvées en 30 jours</small></> : <small>Taux de réussite après 10 révisions</small>}</div></div>
      <p className="doux">Ancrée : tu devrais encore la savoir dans 3 semaines.</p>
      <h3>Révisions à venir</h3>
      <Barres donnees={jours} nom="Cartes à revoir par jour" unite={(n) => `${n} ${n > 1 ? 'cartes' : 'carte'}`} defaut={0} />
    </section>
  )
}

function Controles() {
  const l = useLiveQuery(() => lire<MiniTest[]>('controles', []))
  if (!l?.length) return null
  return <section><h2>Contrôles de la semaine</h2><table><thead><tr><th>Date</th><th>Espagnol</th><th>Anglais</th></tr></thead><tbody>{[...l].reverse().slice(0, 8).map((t) => <tr key={t.jour}><td>{lisible(t.jour, true)}</td><td>{t.es.join(' sur ')}</td><td>{t.en.join(' sur ')}</td></tr>)}</tbody></table></section>
}

/** Les paysages déjà atteints. Rien à gagner : c'est juste le chemin parcouru. */
function Carnet() {
  const ici = useEtapes()
  if (!ici) return null
  return (
    <section>
      <h2>Carnet de voyage</h2>
      <div className="carnet">{(['es', 'en'] as Langue[]).flatMap((l) => SCENES[l].map((s, n) => (
        <figure key={s.lieu} className={n > ici[l] ? 'loin' : ''}><Affiche langue={l} n={n} /><figcaption>{n > ici[l] ? 'À venir' : s.lieu}</figcaption></figure>
      )))}</div>
    </section>
  )
}

function Courbe({ tests }: { tests: TestBlanc[] }) {
  const toefl = useDateToefl()
  const [choisi, setChoisi] = useState<number | null>(null)
  const points = [{ jour: DEPART.jour, total: DEPART.total, depart: true }, ...tests.flatMap((t) => { const x = total(t); return x === null ? [] : [{ jour: t.jour, total: x, depart: false }] })]
    .sort((a, b) => a.jour.localeCompare(b.jour))
  const L = 340, H = 210, g = 38, d = 14, h = 16, b = 26
  const debut = points[0].jour
  const fin = [toefl, points[points.length - 1].jour].sort()[1]
  const duree = Math.max(1, ecart(debut, fin))
  const bas = Math.min(520, Math.floor((Math.min(...points.map((p) => p.total)) - 10) / 20) * 20)
  const haut = Math.max(620, Math.ceil((Math.max(...points.map((p) => p.total)) + 10) / 20) * 20)
  const x = (j: string) => g + (ecart(debut, j) / duree) * (L - g - d)
  const y = (s: number) => h + ((haut - s) / (haut - bas)) * (H - h - b)
  const p = points[choisi ?? points.length - 1] ?? points[0]
  return (
    <div className="bloc">
      <h2>TOEFL : vers {OBJECTIF}</h2>
      <p role="status" className="nb"><strong>{p.total}</strong> <span className="doux">{p.depart ? 'niveau de départ' : 'test blanc'}, {lisible(p.jour, true)}{p.total < OBJECTIF ? ` : encore ${OBJECTIF - p.total} points` : ' : objectif atteint'}</span></p>
      <svg viewBox={`0 0 ${L} ${H}`} width="100%" role="img" aria-label={`Scores : ${points.map((q) => `${lisible(q.jour, true)} ${q.total}`).join(', ')}. Objectif ${OBJECTIF}.`} style={{ display: 'block', fontSize: 11, fill: 'var(--doux)' }}>
        {[bas, 550, haut].map((s) => <g key={s}><line x1={g} x2={L - d} y1={y(s)} y2={y(s)} stroke="var(--trait)" /><text x={g - 11} y={y(s) + 4} textAnchor="end">{s}</text></g>)}
        <line x1={g} x2={L - d} y1={y(OBJECTIF)} y2={y(OBJECTIF)} stroke="var(--encre)" strokeDasharray="4 4" />
        <text x={g - 11} y={y(OBJECTIF) + 4} textAnchor="end" style={{ fill: 'var(--encre)', fontWeight: 650 }}>{OBJECTIF}</text>
        <text x={L - d} y={y(OBJECTIF) - 6} textAnchor="end">Objectif</text>
        <polyline points={points.map((q) => `${x(q.jour)},${y(q.total)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        {points.map((q, i) => (
          <g key={i} onClick={() => setChoisi(i)} onMouseEnter={() => setChoisi(i)} style={{ cursor: 'pointer' }}>
            <circle cx={x(q.jour)} cy={y(q.total)} r="18" fill="transparent" />
            <circle cx={x(q.jour)} cy={y(q.total)} r={q === p ? 6.5 : 5} fill={q.depart ? 'var(--carte)' : 'var(--accent)'} stroke={q.depart ? 'var(--accent)' : 'var(--carte)'} strokeWidth="2" />
          </g>
        ))}
        <text x={g} y={H - 6}>{lisible(debut, true)}</text>
        <text x={L - d} y={H - 6} textAnchor="end">{fin === toefl ? 'TOEFL, ' : ''}{lisible(fin, true)}</text>
      </svg>
      {points.length === 1 && <p className="doux" style={{ margin: '8px 0 0' }}>La courbe commencera à ton premier test blanc complet.</p>}
    </div>
  )
}

function Tests({ tests }: { tests: TestBlanc[] }) {
  const auj = useJour()
  const vide = { id: '', jour: auj, L: '', S: '', R: '' }
  const [f, setF] = useState(vide)
  const lu = (s: Section) => (f[s] === '' ? null : Number(f[s]))
  const valide = CLES.some((s) => f[s] !== '') && CLES.every((s) => { const v = lu(s); return v === null || (Number.isInteger(v) && v >= SECTIONS[s].min && v <= SECTIONS[s].max) })
  const essai = { L: lu('L'), S: lu('S'), R: lu('R') }
  const t = valide ? total(essai) : null
  const manque = CLES.filter((s) => essai[s] === null).map((s) => SECTIONS[s].nom)

  async function enregistrer() {
    const id = f.id || nouvelId()
    await db.transaction('rw', db.tests, db.seances, async () => {
      await db.tests.put({ id, jour: f.jour, ...essai })
      const faites = CLES.filter((s) => essai[s] !== null)
      await db.seances.put({
        id: `test-${id}`, jour: f.jour, ts: Date.now(), langue: 'en', type: 'test',
        minutes: faites.reduce((n, s) => n + SECTIONS[s].minutes, 0),
        detail: `Test blanc, ${faites.map((s) => `${SECTIONS[s].nom} ${essai[s]}`).join(', ')}`,
      })
    })
    setF(vide)
  }
  return (
    <>
      {!tests.some((x) => x.L !== null) && <p>Le Listening n'a pas encore été testé : commence par lui.</p>}
      {tests.length > 0 && (
        <table>
          <thead><tr><th>Date</th><th>L</th><th>S</th><th>R</th><th>Total</th><th /></tr></thead>
          <tbody>{[...tests].reverse().map((x) => (
            <tr key={x.id}>
              <td>{lisible(x.jour, true)}</td>{CLES.map((s) => <td key={s}>{x[s] ?? '–'}</td>)}<td><strong>{total(x) ?? '–'}</strong></td>
              <td><button className="lien" onClick={() => setF({ id: x.id, jour: x.jour, L: String(x.L ?? ''), S: String(x.S ?? ''), R: String(x.R ?? '') })}>Modifier</button></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <form style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); if (valide) enregistrer() }}>
        <div className="rangee">
          {CLES.map((s) => (
            <label key={s} style={{ minWidth: 90 }}>{SECTIONS[s].nom}
              <input type="number" inputMode="numeric" min={SECTIONS[s].min} max={SECTIONS[s].max} placeholder={`${SECTIONS[s].min} à ${SECTIONS[s].max}`} value={f[s]} onChange={(e) => setF({ ...f, [s]: e.target.value })} />
            </label>
          ))}
        </div>
        <label>Date<input type="date" required max={auj} value={f.jour} onChange={(e) => e.target.value && setF({ ...f, jour: e.target.value })} /></label>
        <p className="nb" role="status">
          {t !== null ? <>Total : <strong>{t}</strong>. {t >= OBJECTIF ? 'Objectif atteint.' : `Il manque ${SOMME_VISEE - (essai.L! + essai.S! + essai.R!)} points de section pour ${OBJECTIF}.`}</>
            : valide ? `Pour le total, il manque : ${manque.join(', ')}. Tu pourras compléter plus tard.`
              : 'Entre les scores convertis de chaque section, pas le nombre de bonnes réponses.'}
        </p>
        <div className="rangee">
          <button disabled={!valide}>{f.id ? 'Enregistrer' : 'Ajouter ce test'}</button>
          {f.id && <button type="button" onClick={() => setF(vide)}>Annuler</button>}
          {f.id && <button type="button" onClick={async () => { if (confirm('Supprimer ce test ?')) { await db.tests.delete(f.id); await db.seances.delete(`test-${f.id}`); setF(vide) } }}>Supprimer</button>}
        </div>
      </form>
    </>
  )
}

function Noter() {
  const auj = useJour()
  const [f, setF] = useState({ langue: 'en' as Langue, jour: auj, minutes: '20', detail: '' })
  const [message, setMessage] = useState('')
  const m = Number(f.minutes)
  return (
    <>
      <form onSubmit={async (e) => {
        e.preventDefault()
        await db.seances.add({ id: nouvelId(), jour: f.jour, ts: Date.now(), langue: f.langue, type: 'libre', minutes: m, detail: f.detail.trim() || 'Séance hors app' })
        setF({ ...f, detail: '' }); setMessage('Séance notée.')
      }}>
        <div className="onglets">{(['en', 'es'] as Langue[]).map((l) => <button type="button" key={l} aria-pressed={f.langue === l} onClick={() => setF({ ...f, langue: l })}>{NOM[l]}</button>)}</div>
        <div className="rangee">
          <label>Date<input type="date" required max={auj} value={f.jour} onChange={(e) => e.target.value && setF({ ...f, jour: e.target.value })} /></label>
          <label>Minutes<input type="number" inputMode="numeric" required min={1} max={300} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></label>
        </div>
        <label>Contenu<input value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} /></label>
        <button>Noter</button> <span role="status">{message}</span>
      </form>
    </>
  )
}
