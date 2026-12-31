import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Escale, etape as etapeDe, Heros, Postale, SCENES, useEtapes } from '../lib/affiche'
import { ajouterCartes, echapper } from '../lib/cartes'
import { semaineDuPlan } from '../lib/conseil'
import { db, ecrire, lire } from '../lib/db'
import { Ecouter } from '../lib/ecouter'
import { useSuivi } from '../lib/journal'
import { cleBloc, DIALOGUES, EXPOSES, LECTURES, minutesBloc, NOM_BLOC, prochainBloc, questionsMelange, SEANCES_EN, STRUCTURE, type Bloc, type SeanceAnglais } from '../lib/parcours'
import { Etude, Pied, Suite } from '../lib/exo'
import { Qcm, type Item } from '../lib/qcm'
import { carteChoix } from '../lib/renouveler'
import { Serie, type Resultat } from '../lib/serie'
import { Bascule, Entete, useJour } from '../lib/ui'
import { choisir, QUESTIONS, REGLES, SECONDES, type Question } from '../lib/written'

const ETS = 'https://rt.ets.org/toefl_www/toefl_itp/test_preparation/sample_questions/'
const LIENS = [
  ['Listening : questions officielles', `${ETS}level1_section1_listening_comprehension.html`],
  ['Structure : questions officielles', `${ETS}level1_section2_structure_written_expression.html`],
  ['Reading : questions officielles', `${ETS}level1_section3_reading_comprehension.html`],
  ['Guide du candidat (PDF)', 'https://www.ets.org/content/dam/ets-org/pdfs/toefl-itp-test-taker-handbook.pdf'],
]

export function Anglais() {
  const p = semaineDuPlan(useJour())
  const [regle, setRegle] = useState('')
  const faits = useLiveQuery(() => lire<string[]>('blocsAnglais', []))
  if (!faits) return null
  const presentes = Object.keys(REGLES).filter((r) => QUESTIONS.some((q) => q.regle === r))
  const suite = prochainBloc(faits)
  const ici = etapeDe('en', suite ? SEANCES_EN.indexOf(suite.seance) : SEANCES_EN.length)
  return (
    <>
      <Heros langue="en" n={ici} titre={suite ? suite.seance.titre : 'Parcours terminé'} sur={suite ? `Anglais, séance ${SEANCES_EN.indexOf(suite.seance) + 1} sur ${SEANCES_EN.length}` : 'Anglais'} />
      <div className="feuille">
      <Bascule langue="en" />
      <div>
        {suite ? <>
          <p className="chapeau">{suite.seance.blocs.map((b) => `${NOM_BLOC[b.type]} (${minutesBloc(b)} min)`).join(', ')}. Tu peux t'arrêter après chaque bloc.</p>
          <a className="bouton principal" href="#/anglais/seance">{suite.index ? 'Continuer' : 'Commencer'}</a>
        </> : <p>Refais une séance ci-dessous, ou une série libre.</p>}
      </div>
      <section>
        <h2>Ton voyage</h2>
        {SCENES.en.map((sc, e) => {
          const l = SEANCES_EN.filter((_, i) => etapeDe('en', i) === e)
          const fait = (x: SeanceAnglais) => x.blocs.filter((_, k) => faits.includes(cleBloc(x, k))).length
          const n = l.filter((x) => fait(x) === x.blocs.length).length
          return <details className="escale" key={sc.lieu} open={e === ici}>
            <summary><Escale langue="en" n={e} loin={e > ici} detail={n === l.length ? 'Terminé' : `${n} sur ${l.length}`} /></summary>
            <ol className="trajet">{l.map((x) => <li key={x.id} className={fait(x) === x.blocs.length ? 'fait' : x === suite?.seance ? 'suite' : ''}><a href={`#/anglais/seance/${x.id}`}>{x.titre}<small className="nb">{fait(x) === x.blocs.length ? 'Terminée' : fait(x) ? `${fait(x)} sur ${x.blocs.length}` : `${x.blocs.reduce((t, b) => t + minutesBloc(b), 0)} min`}</small></a></li>)}</ol>
          </details>
        })}
      </section>
      <section className="bloc">
        <h2>Test blanc court</h2>
        <p>Listening, Structure et Reading, au chrono, corrigés à la fin. 53 questions, environ 45 min. Une fois par mois suffit.</p>
        <a className="bouton" href="#/test">Passer le test</a>
      </section>
      <section>
      <details className="plus"><summary><h2>Série libre</h2></summary>
      <div className="bloc">
        <h3>Written Expression</h3>
        <p>Quatre parties soulignées, une seule est fausse. {SECONDES} s par question.</p>
        <label>Règle
          <select value={regle} onChange={(e) => setRegle(e.target.value)}>
            <option value="">Toutes, en commençant par mes erreurs</option>
            {presentes.map((r) => <option key={r} value={r}>{REGLES[r]}</option>)}
          </select>
        </label>
        <div className="rangee">
          {[10, 20].map((n) => <a key={n} className="bouton" href={`#/anglais/entrainement/${n}/${regle}`}>{n} questions</a>)}
        </div>
      </div>
      </details>
      <details className="plus"><summary><h2>Les 5 réflexes</h2></summary>
        <p>Pour chaque mot souligné :</p>
        <ol style={{ paddingLeft: 22, margin: 0 }}>
          <li><b>Verbe</b> : quel est le vrai sujet ? Barre of…, in…, with…, which…</li>
          <li><b>Nom</b> : singulier ou pluriel ? Dénombrable ou non ?</li>
          <li><b>Pronom</b> : quel nom remplace-t-il ? Sujet ou complément ?</li>
          <li><b>Forme</b> : adjectif ou adverbe, nom ou verbe, -ing ou to ?</li>
          <li><b>Parallélisme et comparatifs</b> : X, Y and Z de même forme.</li>
        </ol>
      </details>
      <details className="plus"><summary><h2>Hors de l'app</h2></summary>
        {p?.section === 'Mesure' && <p>Cette semaine : {p.theme}</p>}
        <a href="#/anglais/hors-app">Travailler hors de l'app et le noter</a>
      </details>
      </section>
      </div>
    </>
  )
}

export function HorsApp() {
  return (
    <>
      <Entete titre="Séance hors app" droite={<a href="#/anglais">Retour</a>} />
      <section>
        <h2>Ressources</h2>
        {LIENS.map(([nom, url]) => <div className="ligne" key={url}><a href={url} target="_blank" rel="noreferrer">{nom}</a></div>)}
        <div className="ligne">Livre : Longman Preparation Course for the TOEFL Test</div>
      </section>
      <section>
        <p>Quand tu as fini, note la séance au journal.</p>
        <a className="bouton principal" href="#/progres/noter">Noter la séance</a>
      </section>
    </>
  )
}

export function Entrainement({ n, regle }: { n: number; regle?: string }) {
  const [liste, setListe] = useState<Question[]>([])
  const [bilan, setBilan] = useState<Resultat[] | null>(null)
  const suivre = useSuivi('en', 'written')
  useEffect(() => { db.reponses.toArray().then((r) => setListe(choisir(QUESTIONS, r, n, regle))) }, [])
  if (bilan) return <Bilan resultats={bilan} />
  // Moins de 5 réponses : un essai, pas une séance.
  return liste.length ? <Serie liste={liste} quitter="#/anglais" fini={setBilan} surReponse={(ok, t) => { if (t >= Math.min(5, liste.length)) suivre(`Written Expression : ${ok}/${t}`) }} /> : null
}

function Bilan({ resultats }: { resultats: Resultat[] }) {
  const ok = resultats.filter((r) => r.juste).length
  const ici = useEtapes()
  const regles = [...new Set(resultats.map((r) => r.q.regle))]
  return (
    <>
      <Postale langue="en" n={ici?.en ?? 0} titre="Série terminée">
        <p><span className="grand">{ok}</span> sur {resultats.length}</p>
        {regles.map((r) => {
          const x = resultats.filter((y) => y.q.regle === r)
          return <div className="ligne" key={r}><span>{REGLES[r]}</span><span className="nb">{x.filter((y) => y.juste).length} / {x.length}</span></div>
        })}
      </Postale>
      <div className="apres"><Suite /></div>
    </>
  )
}

/** Séance guidée : le cours, puis les blocs l'un après l'autre. Chaque bloc fini est gardé. */
export function SeanceEn({ id }: { id?: string }) {
  const [ou, setOu] = useState<{ seance: SeanceAnglais; index: number } | null>()
  const [etape, setEtape] = useState<'cours' | 'bloc' | 'pause'>('cours')
  const [note, setNote] = useState({ ok: 0, sur: 0 })
  const suivre = useSuivi('en', 'written')
  useEffect(() => {
    lire<string[]>('blocsAnglais', []).then((f) => {
      const choisie = SEANCES_EN.find((s) => s.id === id)
      // Une séance choisie et déjà finie se refait depuis le début.
      setOu(prochainBloc(f, id) ?? (choisie ? { seance: choisie, index: 0 } : null))
    })
  }, [])
  if (ou === undefined) return null
  if (!ou) return <><Entete titre="Anglais" /><p>Tu as fini les 12 séances.</p><a href="#/anglais">Choisir une séance à refaire</a></>
  const { seance, index } = ou
  const bloc = seance.blocs[index]
  const numero = SEANCES_EN.indexOf(seance) + 1
  const aller = (e: typeof etape) => { setEtape(e); scrollTo(0, 0) }
  const noter = (ok: number, sur: number) => { if (sur >= 4) suivre(`Séance ${numero}, ${seance.titre} : ${NOM_BLOC[bloc.type].toLowerCase()}, ${ok}/${sur}`) }
  async function fini(ok: number, sur: number) {
    const f = await lire<string[]>('blocsAnglais', []), k = cleBloc(seance, index)
    if (!f.includes(k)) await ecrire('blocsAnglais', [...f, k])
    setNote({ ok, sur }); aller('pause')
  }
  const cours = <ul>{seance.cours.map((c) => <li key={c}>{c}</li>)}</ul>
  if (etape === 'cours') return (
    <Etude titre={seance.titre} valeur={0} quitter="#/anglais"><div className="exo"><div className="exo-corps lecon">{cours}</div>
      <Pied action={`${NOM_BLOC[bloc.type]}, ${minutesBloc(bloc)} min`} suite={() => aller('bloc')} /></div></Etude>
  )
  const suivant = seance.blocs[index + 1]
  if (etape === 'pause') return (
    <>
      <Postale langue="en" n={etapeDe('en', numero - 1)} titre={suivant ? 'Bloc terminé' : 'Séance terminée'}>
        <p><span className="grand">{note.ok}</span> sur {note.sur}</p>
      </Postale>
      <div className="apres">{suivant ? <><button className="principal" onClick={() => { setOu({ seance, index: index + 1 }); aller('bloc') }}>Continuer : {NOM_BLOC[suivant.type].toLowerCase()}, {minutesBloc(suivant)} min</button><a className="bouton discret" href="#/">M'arrêter là</a></> : <Suite />}</div>
    </>
  )
  return <Exercice key={index} seance={seance} bloc={bloc} noter={noter} fini={fini} />
}

function Exercice({ seance, bloc, noter, fini }: { seance: SeanceAnglais; bloc: Bloc; noter: (ok: number, sur: number) => void; fini: (ok: number, sur: number) => void }) {
  const [written, setWritten] = useState<Question[]>([])
  const [items, setItems] = useState<Item[]>([])
  useEffect(() => {
    (async () => {
      const r = await db.reponses.toArray()
      if (bloc.type === 'written') return setWritten(choisir(bloc.regle ? QUESTIONS.filter((q) => q.regle === bloc.regle) : questionsMelange(seance.id), r, bloc.n!))
      if (bloc.type === 'structure') {
        const l = STRUCTURE.filter((q) => !bloc.regle || q.regle === bloc.regle)
        return setItems(choisir(l, r, bloc.n!).map((q) => ({ id: q.id, regle: q.regle, question: q.phrase, choix: q.choix, explication: q.explication, rate: () => { carteChoix(q) } })))
      }
      if (bloc.type === 'ecoute') return setItems(DIALOGUES.slice(bloc.debut! - 1, bloc.debut! - 1 + bloc.n!).map((d) => ({
        id: d.id, regle: 'ecoute', question: d.type === 'suggestion' ? 'What does the second speaker suggest?' : 'What does the second speaker mean?', choix: d.choix, explication: d.explication,
        avant: <Ecouter langue="en" max={1} texte="Écouter (une seule fois, comme au test)" lignes={[{ texte: d.a, voix: 1 }, { texte: d.b, voix: 2 }]} />,
        apres: <><Ecouter langue="en" texte="Réécouter avec le texte" lignes={[{ texte: d.a, voix: 1 }, { texte: d.b, voix: 2 }]} /><p lang="en">– {d.a}<br />– {d.b}</p></>,
      })))
      const l = bloc.type === 'expose' ? EXPOSES.find((x) => x.id === bloc.id)! : LECTURES.find((x) => x.id === bloc.id)!
      setItems(l.questions.map((q, i) => ({ id: `${l.id}-${i}`, regle: bloc.type, question: q.q, choix: q.choix, explication: q.explication })))
    })()
  }, [])
  if (written.length) return <Serie liste={written} quitter="#/anglais" surReponse={noter} fini={(r) => fini(r.filter((x) => x.juste).length, r.length)} />
  if (!items.length) return null
  if (bloc.type === 'expose') return <Expose id={bloc.id!} items={items} noter={noter} fini={fini} />
  if (bloc.type === 'lecture') return <Lecture id={bloc.id!} items={items} noter={noter} fini={fini} />
  return <Qcm titre={bloc.type === 'structure' ? 'Complète la phrase' : 'Écoute, puis réponds'} quitter="#/anglais" items={items} langue="en" secondes={bloc.type === 'structure' ? SECONDES : undefined} surReponse={noter} fini={fini} />
}

interface Long { id: string; items: Item[]; noter: (ok: number, sur: number) => void; fini: (ok: number, sur: number) => void }

function Expose({ id, items, noter, fini }: Long) {
  const x = EXPOSES.find((e) => e.id === id)!
  const [etape, setEtape] = useState<'ecoute' | 'questions' | 'texte'>('ecoute')
  const [ok, setOk] = useState(0)
  const lignes = x.lignes.map(([voix, texte]) => ({ voix, texte }))
  const quitter = '#/anglais'
  if (etape === 'questions') return <Qcm titre="Réponds avec tes notes" quitter={quitter} items={items} langue="en" surReponse={noter} fini={(n) => { setOk(n); setEtape('texte'); scrollTo(0, 0) }} />
  if (etape === 'ecoute') return (
    <Etude titre="Une seule écoute, comme au test" valeur={0} quitter={quitter}><div className="exo"><div className="exo-corps">
      <p>Prends un papier : note les chiffres, les noms et les raisons.</p>
      <Ecouter langue="en" max={1} lignes={lignes} surFin={() => setEtape('questions')} />
    </div></div></Etude>
  )
  return (
    <Etude titre="Réécoute avec le texte" valeur={0.9} quitter={quitter}><div className="exo"><div className="exo-corps texte">
      <Ecouter langue="en" lignes={lignes} />
      <div lang="en">{x.lignes.map(([v, t]) => <p key={t}>{x.lignes.some((l) => l[0] === 2) ? <b>{v === 1 ? 'A' : 'B'} </b> : ''}{t}</p>)}</div>
    </div><Pied action="Terminer" suite={() => fini(ok, items.length)} /></div></Etude>
  )
}

function Lecture({ id, items, noter, fini }: Long) {
  const x = LECTURES.find((e) => e.id === id)!
  const [ok, setOk] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const debut = useRef(Date.now())
  const [duree, setDuree] = useState(0)
  if (ok !== null) return (
    <Etude titre="Les mots du texte" valeur={0.95} quitter="#/anglais"><div className="exo"><div className="exo-corps">
      <p>{ok} sur {items.length} en {duree} min. Repère du test : 1,1 min par question, lecture comprise.</p>
      {x.mots.map(([en, fr]) => <div className="ligne" key={en}><strong lang="en">{en}</strong><span>{fr}</span></div>)}
      <p className="doux" style={{ marginTop: 12 }}>{message}</p>
    </div><Pied action="Terminer" suite={() => fini(ok, items.length)} /></div></Etude>
  )
  return <Qcm titre={x.titre} quitter="#/anglais" items={items} langue="en" surReponse={noter} haut={<details className="texte passage" open><summary>Texte</summary><div lang="en">{x.paragraphes.map((p) => <p key={p}>{p}</p>)}</div></details>}
    fini={async (n) => {
      setDuree(Math.max(1, Math.round((Date.now() - debut.current) / 60000))); setOk(n); scrollTo(0, 0)
      const r = await ajouterCartes('en', x.mots.map(([en, fr, phrase]) => ({ recto: `${echapper(fr)}<br><i>${echapper(phrase)}</i>`, verso: echapper(en), note: '' })))
      setMessage(r.ajoutees ? `Ces ${r.ajoutees} mots rejoignent tes cartes.` : 'Ces mots sont déjà dans tes cartes.')
    }} />
}
