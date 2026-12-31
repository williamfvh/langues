import { useEffect, useRef, useState } from 'react'
import { Postale, useEtapes } from '../lib/affiche'
import { jour } from '../lib/dates'
import { db, ecrire, lire, nouvelId } from '../lib/db'
import { Ecouter } from '../lib/ecouter'
import { Etude, Pied, Suite } from '../lib/exo'
import { useSuivi } from '../lib/journal'
import { DIALOGUES, EXPOSES, LECTURES, STRUCTURE } from '../lib/parcours'
import { carteChoix, carteEcrit } from '../lib/renouveler'
import type { Section } from '../lib/score'
import type { Ligne } from '../lib/voix'
import { choisir, decouper, fautif, QUESTIONS, type Question } from '../lib/written'

export type TestCourt = { jour: string } & Record<Section, [number, number]>
interface Item { id: string; regle: string; enonce: string; bonne: string; choix: string[]; explication: string; written?: Question; audio?: Ligne[]; seul?: boolean; texte?: string[]; carte?: () => void }
interface Partie { cle: Section; nom: string; minutes: number; aide: string; items: Item[] }
const melange = <T,>(l: T[]) => l.map((x) => ({ x, h: Math.random() })).sort((a, b) => a.h - b.h).map((y) => y.x)
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

async function composer(): Promise<Partie[]> {
  const r = await db.reponses.toArray()
  const vu = (id: string) => Math.max(0, ...r.filter((x) => x.question.startsWith(id)).map((x) => x.ts))
  const anciens = <T extends { id: string }>(l: T[], n: number) => melange(l).sort((a, b) => vu(`${a.id}-`) - vu(`${b.id}-`)).slice(0, n)
  const lignes = (l: [1 | 2, string][]): Ligne[] => l.map(([voix, texte]) => ({ voix, texte }))
  const dialogues: Item[] = choisir(DIALOGUES.map((d) => ({ ...d, regle: 'ecoute' })), r, 15).map((d) => ({ id: d.id, regle: 'ecoute', enonce: d.type === 'suggestion' ? 'What does the second speaker suggest?' : 'What does the second speaker mean?', bonne: d.choix[0], choix: melange(d.choix), explication: d.explication, audio: [{ texte: d.a, voix: 1 }, { texte: d.b, voix: 2 }] }))
  const longs = anciens(EXPOSES, 2).flatMap((x): Item[] => [{ id: `audio-${x.id}`, regle: '', enonce: 'Écoute une fois, prends des notes. Les questions suivent.', bonne: '', choix: [], explication: '', audio: lignes(x.lignes), seul: true },
    ...x.questions.map((q, i) => ({ id: `${x.id}-${i}`, regle: 'expose', enonce: q.q, bonne: q.choix[0], choix: melange(q.choix), explication: q.explication }))])
  const structure: Item[] = choisir(STRUCTURE, r, 8).map((q) => ({ id: q.id, regle: q.regle, enonce: q.phrase, bonne: q.choix[0], choix: melange(q.choix), explication: q.explication, carte: () => { carteChoix(q) } }))
  const written: Item[] = choisir(QUESTIONS, r, 12).map((q) => ({ id: q.id, regle: q.regle, enonce: '', bonne: q.erreur, choix: ['A', 'B', 'C', 'D'], explication: q.explication, written: q, carte: () => { carteEcrit(q) } }))
  const lecture = anciens(LECTURES, 2).flatMap((x): Item[] => x.questions.map((q, i) => ({ id: `${x.id}-${i}`, regle: 'lecture', enonce: q.q, bonne: q.choix[0], choix: melange(q.choix), explication: q.explication, texte: x.paragraphes })))
  return [
    { cle: 'L', nom: 'Listening', minutes: 17, aide: 'Chaque enregistrement passe une seule fois. Pas de retour en arrière.', items: [...dialogues, ...longs] },
    { cle: 'S', nom: 'Structure and Written Expression', minutes: 13, aide: "D'abord des phrases à compléter, puis l'erreur à trouver. Le retour en arrière est permis.", items: [...structure, ...written] },
    { cle: 'R', nom: 'Reading', minutes: 15, aide: 'Deux textes. Le retour en arrière est permis.', items: lecture },
  ]
}

/** Test blanc court : les trois sections du TOEFL ITP, chronométrées, corrigées seulement à la fin. */
export function TestBlancCourt() {
  const [parties, setParties] = useState<Partie[]>()
  const [n, setN] = useState(0)
  const [enCours, setEnCours] = useState(false)
  const [rep, setRep] = useState<Record<string, string>>({})
  const [avant, setAvant] = useState<TestCourt | null>(null)
  const suivre = useSuivi('en', 'test'), ici = useEtapes()
  useEffect(() => { composer().then(setParties); lire<TestCourt[]>('testsCourts', []).then((l) => setAvant(l.at(-1) ?? null)) }, [])
  if (!parties) return null
  const questions = (p: Partie) => p.items.filter((x) => !x.seul)
  const score = (p: Partie, r = rep): [number, number] => [questions(p).filter((x) => r[x.id] === x.bonne).length, questions(p).length]
  async function finir(r: Record<string, string>, temps: Record<string, number>) {
    const p = parties![n], tout = { ...rep, ...r }
    setRep(tout)
    // Une question laissée vide compte comme fausse dans le score, sans fausser les taux par règle.
    await db.reponses.bulkAdd(questions(p).filter((x) => r[x.id]).map((x) => ({ id: nouvelId(), question: x.id, regle: x.regle, juste: r[x.id] === x.bonne, ms: temps[x.id] ?? 0, ts: Date.now() })))
    for (const x of questions(p)) if (r[x.id] !== x.bonne) x.carte?.()
    await suivre(`Test blanc court : ${parties!.slice(0, n + 1).map((y) => `${y.nom.split(' ')[0]} ${score(y, tout).join('/')}`).join(', ')}`)
    if (n === 2) {
      const [L, S, R] = parties!.map((y) => score(y, tout))
      await ecrire('testsCourts', [...await lire<TestCourt[]>('testsCourts', []), { jour: jour(), L, S, R }])
    }
    setEnCours(false); setN(n + 1); scrollTo(0, 0)
  }
  if (n < 3) {
    const p = parties[n]
    if (enCours) return <Section key={n} p={p} n={n} fini={finir} />
    return (
      <Etude titre={`Section ${n + 1} sur 3 : ${p.nom}`} valeur={n / 3} quitter="#/anglais" perte={n > 0}><div className="exo"><div className="exo-corps lecon"><ul>
        {n === 0 && <><li>Un test court, environ 45 min, avec les trois sections du TOEFL ITP. Rien n'est corrigé avant la fin.</li><li>Il te faut du calme, le son, et un papier pour les notes.</li></>}
        <li>{questions(p).length} questions, {p.minutes} min. {p.aide}</li><li>Réponds à tout : une mauvaise réponse n'enlève rien.</li></ul>
      </div><Pied action={n ? 'Continuer' : 'Commencer'} suite={() => { setEnCours(true); scrollTo(0, 0) }} /></div></Etude>
    )
  }
  const scores = parties.map((p) => ({ p, s: score(p) })), faible = [...scores].sort((a, b) => a.s[0] / a.s[1] - b.s[0] / b.s[1])[0]
  return (
    <>
      <Postale langue="en" n={ici?.en ?? 0} titre="Test terminé">
        {scores.map(({ p, s }) => <p key={p.cle}><strong>{p.nom.split(' ')[0]}</strong> : {s[0]} sur {s[1]}, soit {Math.round((s[0] / s[1]) * 100)} %{avant && ` (${Math.round((avant[p.cle][0] / avant[p.cle][1]) * 100)} % la dernière fois)`}</p>)}
        <p>Section à travailler d'abord : {faible.p.nom.split(' ')[0]}.</p>
      </Postale>
      <p className="doux" style={{ marginTop: 14 }}>Ce n'est pas un score TOEFL. Le vrai test a 140 questions, et seul un test officiel donne une note entre 310 et 677.</p>
      <div className="apres"><Suite /></div>
      {scores.map(({ p, s }) => s[0] < s[1] && <section key={p.cle}><h2>{p.nom.split(' ')[0]}, à revoir</h2>{questions(p).filter((x) => rep[x.id] !== x.bonne).map((x) => (
        <div className="reprise" key={x.id}>
          {x.audio && <p lang="en" className="doux">{x.audio.map((l) => l.texte).join(' – ')}</p>}
          <p lang="en">{x.written ? decouper(x.written.phrase).map((m) => m.texte).join('') : x.enonce}</p>
          <p lang="en">{x.written ? <><s>{fautif(x.written)}</s> <strong>{x.written.correction}</strong></> : <>{rep[x.id] ? <s>{rep[x.id]}</s> : <span lang="fr">Sans réponse.</span>} <strong>{x.bonne}</strong></>}</p>
          <p className="doux">{x.explication}</p>
        </div>))}</section>)}
    </>
  )
}

function Section({ p, n, fini }: { p: Partie; n: number; fini: (r: Record<string, string>, t: Record<string, number>) => void }) {
  const [i, setI] = useState(0)
  const [rep, setRep] = useState<Record<string, string>>({})
  const [ecoute, setEcoute] = useState(false)
  const [reste, setReste] = useState(p.minutes * 60)
  const debut = useRef(Date.now()), arrivee = useRef(Date.now()), temps = useRef<Record<string, number>>({}), clos = useRef(false)
  const courant = useRef({ rep, id: '' })
  const x = p.items[i], retour = p.cle !== 'L' && i > 0, dernier = i + 1 === p.items.length
  courant.current = { rep, id: x.id }
  const mesurer = () => { const { id } = courant.current; temps.current[id] = (temps.current[id] ?? 0) + Date.now() - arrivee.current; arrivee.current = Date.now() }
  const clore = () => { if (clos.current) return; clos.current = true; mesurer(); fini(courant.current.rep, temps.current) }
  const aller = (k: number) => { mesurer(); setEcoute(false); setI(k); scrollTo(0, 0) }
  useEffect(() => {
    const t = setInterval(() => { const s = Math.ceil(p.minutes * 60 - (Date.now() - debut.current) / 1000); setReste(Math.max(0, s)); if (s <= 0) clore() }, 500)
    return () => clearInterval(t)
  }, [])
  const choisir1 = (c: string) => setRep({ ...rep, [x.id]: c })
  return (
    <Etude titre={x.written ? 'Touche la partie fausse' : p.nom.split(' ')[0]} valeur={(n + (i + 1) / p.items.length) / 3} quitter="#/anglais" perte large={!!x.texte}
      droite={<span className={`chrono nb${reste <= 60 ? ' presse' : ''}`} role="timer" aria-label={`Temps restant : ${mmss(reste)}`}>{mmss(reste)}</span>}>
      <div className={x.texte ? 'exo avec-texte' : 'exo'}>
        {x.texte && <details className="texte passage" open><summary>Texte</summary><div lang="en">{x.texte.map((t) => <p key={t}>{t}</p>)}</div></details>}
        <div className="exo-corps" key={i}>
          {x.audio && <Ecouter langue="en" max={1} texte="Écouter (une seule fois)" lignes={x.audio} surFin={() => setEcoute(true)} />}
          {x.written ? <div className="question" lang="en">{decouper(x.written.phrase).map((m, k) => m.lettre
            ? <button key={k} aria-pressed={rep[x.id] === m.lettre} aria-label={`${m.lettre} : ${m.texte}`} onClick={() => choisir1(m.lettre!)}>{m.texte}<span aria-hidden="true">{m.lettre}</span></button> : <span key={k}>{m.texte}</span>)}</div>
            : <><p className="enonce" lang={x.seul ? undefined : 'en'}>{x.enonce}</p><div className="choix" lang="en">{x.choix.map((c, k) => <button key={c} aria-pressed={rep[x.id] === c} onClick={() => choisir1(c)}><kbd aria-hidden="true">{k + 1}</kbd><span>{c}</span></button>)}</div></>}
        </div>
        <div className="pied"><div><div className="rangee">{retour && <button onClick={() => aller(i - 1)}>Précédente</button>}
          <button className="principal" disabled={x.seul && !ecoute} onClick={() => (dernier ? clore() : aller(i + 1))}>{dernier ? 'Finir la section' : rep[x.id] || x.seul ? 'Suivante' : 'Passer'}</button></div></div></div>
      </div>
    </Etude>
  )
}
