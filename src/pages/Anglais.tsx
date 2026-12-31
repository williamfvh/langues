import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Escale, etape as etapeDe, Heros, Postale, SCENES, useEtapes } from '../lib/affiche'
import { ajouterCartes, echapper } from '../lib/cartes'
import { semaineDuPlan } from '../lib/conseil'
import { db, ecrire, lire, nouvelId } from '../lib/db'
import { Ecouter } from '../lib/ecouter'
import { useSuivi } from '../lib/journal'
import { cleBloc, DIALOGUES, EXPOSES, LECTURES, minutesBloc, NOM_BLOC, prochainBloc, questionsMelange, SEANCES_EN, STRUCTURE, type Bloc, type SeanceAnglais } from '../lib/parcours'
import { Qcm, type Item } from '../lib/qcm'
import { Barre, Entete, useJour } from '../lib/ui'
import { choisir, decouper, fautif, QUESTIONS, REGLES, SECONDES, type Question } from '../lib/written'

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
      <div>
        {suite ? <>
          <p className="chapeau">{suite.seance.blocs.map((b) => `${NOM_BLOC[b.type]} (${minutesBloc(b)} min)`).join(', ')}. Tu peux t'arrêter après chaque bloc.</p>
          <a className="bouton principal" href="#/anglais/seance">{suite.index ? 'Continuer' : 'Commencer'}</a>
        </> : <p>Refais une séance ci-dessous, ou une série libre.</p>}
      </div>
      <section>
        <h2>Les 12 séances</h2>
        {SCENES.en.map((sc, e) => <div className="escale" key={sc.lieu}>
          <Escale langue="en" n={e} loin={e > ici} />
          <ol className="trajet">{SEANCES_EN.map((x, i) => {
            if (etapeDe('en', i) !== e) return null
            const n = x.blocs.filter((_, k) => faits.includes(cleBloc(x, k))).length
            return <li key={x.id} className={n === x.blocs.length ? 'fait' : x === suite?.seance ? 'suite' : ''}><a href={`#/anglais/seance/${x.id}`}>{x.titre}<small className="nb">{n === x.blocs.length ? 'Terminée' : n ? `${n} blocs sur ${x.blocs.length}` : `${x.blocs.reduce((t, b) => t + minutesBloc(b), 0)} min`}</small></a></li>
          })}</ol>
        </div>)}
      </section>
      <section>
      <h2>Série libre</h2>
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
      </section>
      <section>
        <h2>Les 5 réflexes, pour chaque mot souligné</h2>
        <ol style={{ paddingLeft: 22, margin: 0 }}>
          <li><b>Verbe</b> : quel est le vrai sujet ? Barre of…, in…, with…, which…</li>
          <li><b>Nom</b> : singulier ou pluriel ? Dénombrable ou non ?</li>
          <li><b>Pronom</b> : quel nom remplace-t-il ? Sujet ou complément ?</li>
          <li><b>Forme</b> : adjectif ou adverbe, nom ou verbe, -ing ou to ?</li>
          <li><b>Parallélisme et comparatifs</b> : X, Y and Z de même forme.</li>
        </ol>
      </section>
      <section>
        <h2>Hors de l'app</h2>
        {p?.section === 'Mesure' && <p>Cette semaine : {p.theme}</p>}
        <a href="#/anglais/hors-app">Travailler hors de l'app et le noter</a>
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
  return liste.length ? <Serie liste={liste} fini={setBilan} surReponse={(ok, t) => { if (t >= Math.min(5, liste.length)) suivre(`Written Expression : ${ok}/${t}`) }} /> : null
}

interface Resultat { q: Question; juste: boolean }

function Serie({ liste, surReponse, fini }: { liste: Question[]; surReponse: (justes: number, total: number) => void; fini: (r: Resultat[]) => void }) {
  const [i, setI] = useState(0)
  const [choix, setChoix] = useState<string | null>(null) // lettre, ou '-' si le temps est écoulé
  const [reste, setReste] = useState(SECONDES)
  const [resultats, setResultats] = useState<Resultat[]>([])
  const debut = useRef(Date.now())
  const repondu = useRef(false)
  const q = liste[i]

  function repondre(lettre: string) {
    if (repondu.current) return
    repondu.current = true
    const juste = lettre === q.erreur
    setChoix(lettre)
    const r = [...resultats, { q, juste }]
    setResultats(r)
    db.reponses.add({ id: nouvelId(), question: q.id, regle: q.regle, juste, ms: Math.min(Date.now() - debut.current, SECONDES * 1000), ts: Date.now() })
    surReponse(r.filter((x) => x.juste).length, r.length)
  }
  useEffect(() => {
    if (!q || choix) return
    const t = setInterval(() => {
      const s = Math.ceil(SECONDES - (Date.now() - debut.current) / 1000)
      setReste(Math.max(0, s))
      if (s <= 0) repondre('-')
    }, 250)
    return () => clearInterval(t)
  }, [i, choix])

  const juste = choix === q.erreur
  return (
    <>
      <Entete titre={`Question ${i + 1} sur ${liste.length}`} droite={<a href="#/anglais">Arrêter</a>} />
      <div className={`nb ${!choix && reste <= 10 ? 'mauvais' : 'doux'}`} role="timer">{choix ? REGLES[q.regle] : `${reste} s`}</div>
      <Barre valeur={reste / SECONDES} />
      <div className="bloc question" lang="en">
        {decouper(q.phrase).map((m, k) => m.lettre
          ? <button key={k} disabled={!!choix} onClick={() => repondre(m.lettre!)}
              className={choix ? (m.lettre === q.erreur ? 'bonne' : m.lettre === choix ? 'ratee' : '') : ''}
              aria-label={`${m.lettre} : ${m.texte}`}>{m.texte}<span aria-hidden="true">{m.lettre}</span></button>
          : <span key={k}>{m.texte}</span>)}
      </div>
      {!choix && <p className="doux" style={{ marginTop: 12 }}>Touche la partie fausse.</p>}
      {choix && (
        <div className="bloc" role="status">
          <h2 className={juste ? 'bon' : 'mauvais'}>{juste ? 'Juste' : choix === '-' ? `Temps écoulé. C'était ${q.erreur}` : `Non, c'était ${q.erreur}`}</h2>
          <p lang="en">{fautif(q)} → <strong>{q.correction}</strong></p>
          <p>{q.explication}</p>
          {!juste && <CreerCarte q={q} />}
          <button className="principal" onClick={() => { if (i + 1 === liste.length) return fini(resultats); debut.current = Date.now(); repondu.current = false; setReste(SECONDES); setChoix(null); setI(i + 1) }}>
            {i + 1 < liste.length ? 'Question suivante' : 'Voir le bilan'}
          </button>
        </div>
      )}
    </>
  )
}

function CreerCarte({ q }: { q: Question }) {
  const [etat, setEtat] = useState('')
  if (etat) return <p className="doux">{etat}</p>
  return (
    <button style={{ width: '100%', marginBottom: 10 }} onClick={async () => {
      const phrase = decouper(q.phrase).map((m) => (m.lettre === q.erreur ? `<u>${echapper(m.texte)}</u>` : echapper(m.texte))).join('')
      const r = await ajouterCartes('en', [{ recto: `Trouve l'erreur :<br><i>${phrase}</i>`, verso: `${echapper(fautif(q))} → <b>${echapper(q.correction)}</b>`, note: echapper(q.explication) }])
      setEtat(r.ajoutees ? 'Carte créée.' : 'Cette carte existe déjà.')
    }}>Créer une carte</button>
  )
}

function Bilan({ resultats }: { resultats: Resultat[] }) {
  const ok = resultats.filter((r) => r.juste).length
  const ici = useEtapes()
  const regles = [...new Set(resultats.map((r) => r.q.regle))]
  return (
    <>
      <Entete titre="Bilan" />
      <Postale langue="en" n={ici?.en ?? 0} titre="Série terminée">
        <p><span className="grand">{ok}</span> sur {resultats.length}</p>
        {regles.map((r) => {
          const x = resultats.filter((y) => y.q.regle === r)
          return <div className="ligne" key={r}><span>{REGLES[r]}</span><span className="nb">{x.filter((y) => y.juste).length} / {x.length}</span></div>
        })}
        <p className="doux" style={{ marginTop: 12 }}>Séance notée au journal.</p>
        <a className="bouton principal" href="#/">Retour à l'accueil</a>
      </Postale>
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
    <>
      <Entete titre={`Séance ${numero} : ${seance.titre}`} droite={<a href="#/anglais">Retour</a>} />
      <div className="bloc lecon">{cours}
        <button className="principal" onClick={() => aller('bloc')}>{NOM_BLOC[bloc.type]}, {minutesBloc(bloc)} min</button>
      </div>
    </>
  )
  const suivant = seance.blocs[index + 1]
  if (etape === 'pause') return (
    <>
      <Postale langue="en" n={etapeDe('en', numero - 1)} titre={suivant ? 'Bloc terminé' : 'Séance terminée'}>
        <p><span className="grand">{note.ok}</span> sur {note.sur}</p>
        <p className="doux">Noté au journal.</p>
        {suivant && <button className="principal" style={{ marginBottom: 10 }} onClick={() => { setOu({ seance, index: index + 1 }); aller('bloc') }}>Continuer : {NOM_BLOC[suivant.type].toLowerCase()}, {minutesBloc(suivant)} min</button>}
        <a className={suivant ? 'bouton' : 'bouton principal'} style={{ width: '100%' }} href="#/">{suivant ? "M'arrêter là" : "Retour à l'accueil"}</a>
      </Postale>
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
        return setItems(choisir(l, r, bloc.n!).map((q) => ({ id: q.id, regle: q.regle, question: q.phrase, choix: q.choix, explication: q.explication })))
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
  const entete = <Entete titre={NOM_BLOC[bloc.type]} droite={<a href="#/anglais">Arrêter</a>} />
  if (written.length) return <Serie liste={written} surReponse={noter} fini={(r) => fini(r.filter((x) => x.juste).length, r.length)} />
  if (!items.length) return null
  if (bloc.type === 'expose') return <Expose id={bloc.id!} items={items} noter={noter} fini={fini} />
  if (bloc.type === 'lecture') return <Lecture id={bloc.id!} items={items} noter={noter} fini={fini} />
  return <>{entete}<Qcm items={items} langue="en" secondes={bloc.type === 'structure' ? SECONDES : undefined} surReponse={noter} fini={fini} /></>
}

interface Long { id: string; items: Item[]; noter: (ok: number, sur: number) => void; fini: (ok: number, sur: number) => void }

function Expose({ id, items, noter, fini }: Long) {
  const x = EXPOSES.find((e) => e.id === id)!
  const [etape, setEtape] = useState<'ecoute' | 'questions' | 'texte'>('ecoute')
  const [ok, setOk] = useState(0)
  const lignes = x.lignes.map(([voix, texte]) => ({ voix, texte }))
  return (
    <>
      <Entete titre="Écoute longue" droite={<a href="#/anglais">Arrêter</a>} />
      {etape === 'ecoute' && <div className="bloc">
        <p>Une seule écoute, comme au test. Prends un papier : note les chiffres, les noms et les raisons.</p>
        <Ecouter langue="en" max={1} lignes={lignes} surFin={() => setEtape('questions')} />
      </div>}
      {etape === 'questions' && <Qcm items={items} langue="en" surReponse={noter} fini={(n) => { setOk(n); setEtape('texte'); scrollTo(0, 0) }} />}
      {etape === 'texte' && <div className="bloc texte">
        <h2>Réécoute avec le texte</h2>
        <Ecouter langue="en" lignes={lignes} />
        <div lang="en">{x.lignes.map(([v, t]) => <p key={t}>{x.lignes.some((l) => l[0] === 2) ? `${v === 1 ? 'A' : 'B'} : ` : ''}{t}</p>)}</div>
        <button className="principal" onClick={() => fini(ok, items.length)}>Terminer</button>
      </div>}
    </>
  )
}

function Lecture({ id, items, noter, fini }: Long) {
  const x = LECTURES.find((e) => e.id === id)!
  const [ok, setOk] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const debut = useRef(Date.now())
  const [duree, setDuree] = useState(0)
  if (ok !== null) return (
    <>
      <Entete titre="Mots du texte" />
      <div className="bloc">
        <p>{ok} sur {items.length} en {duree} min. Repère du test : 1,1 min par question, lecture comprise.</p>
        {x.mots.map(([en, fr]) => <div className="ligne" key={en}><strong lang="en">{en}</strong><span>{fr}</span></div>)}
        <button style={{ width: '100%', margin: '14px 0 10px' }} disabled={!!message} onClick={async () => {
          const r = await ajouterCartes('en', x.mots.map(([en, fr, phrase]) => ({ recto: `${echapper(fr)}<br><i>${echapper(phrase)}</i>`, verso: echapper(en), note: '' })))
          setMessage(r.ajoutees ? `${r.ajoutees} cartes ajoutées` : 'Déjà dans tes cartes')
        }}>{message || 'Ajouter ces mots à mes cartes'}</button>
        <button className="principal" onClick={() => fini(ok, items.length)}>Terminer</button>
      </div>
    </>
  )
  return (
    <>
      <Entete titre={x.titre} droite={<a href="#/anglais">Arrêter</a>} />
      <details className="bloc texte" open style={{ marginBottom: 14 }}><summary>Texte</summary><div lang="en">{x.paragraphes.map((p) => <p key={p}>{p}</p>)}</div></details>
      <Qcm items={items} langue="en" surReponse={noter} fini={(n) => { setDuree(Math.max(1, Math.round((Date.now() - debut.current) / 60000))); setOk(n); scrollTo(0, 0) }} />
    </>
  )
}
