import { useEffect, useRef, useState } from 'react'
import { ajouterCartes, echapper } from '../lib/cartes'
import { semaineDuPlan } from '../lib/conseil'
import { db, nouvelId } from '../lib/db'
import { useSuivi } from '../lib/journal'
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
  const presentes = Object.keys(REGLES).filter((r) => QUESTIONS.some((q) => q.regle === r))
  return (
    <>
      <Entete titre="Anglais" />
      <div className="bloc">
        <h2>Written Expression</h2>
        <p>Quatre parties soulignées, une seule est fausse. {SECONDES} s par question.</p>
        <label>Règle
          <select value={regle} onChange={(e) => setRegle(e.target.value)}>
            <option value="">Selon le programme de la semaine</option>
            {presentes.map((r) => <option key={r} value={r}>{REGLES[r]}</option>)}
          </select>
        </label>
        <div className="rangee">
          {[10, 20].map((n) => <a key={n} className="bouton" href={`#/anglais/entrainement/${n}/${regle}`}>{n} questions</a>)}
        </div>
      </div>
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
        <h2>Programme</h2>
        <p>{p ? `Semaine ${p.numero} sur 16. ${p.section} : ${p.theme}` : 'Le programme de 16 semaines est terminé.'}</p>
        <a href="#/anglais/hors-app">Travailler hors de l'app et le noter</a>
      </section>
    </>
  )
}

export function HorsApp() {
  const p = semaineDuPlan(useJour())
  return (
    <>
      <Entete titre="Séance hors app" droite={<a href="#/anglais">Retour</a>} />
      {p && <div className="bloc"><h2>{p.section}</h2><p>{p.theme}</p></div>}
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
  const p = semaineDuPlan(useJour())
  const [liste, setListe] = useState<Question[]>([])
  useEffect(() => { db.reponses.toArray().then((r) => setListe(choisir(QUESTIONS, r, n, regle || p?.regle))) }, [])
  return liste.length ? <Serie liste={liste} /> : null
}

function Serie({ liste }: { liste: Question[] }) {
  const [i, setI] = useState(0)
  const [choix, setChoix] = useState<string | null>(null) // lettre, ou '-' si le temps est écoulé
  const [reste, setReste] = useState(SECONDES)
  const [resultats, setResultats] = useState<{ q: Question; juste: boolean }[]>([])
  const debut = useRef(Date.now())
  const repondu = useRef(false)
  const suivre = useSuivi('en', 'written')
  const q = liste[i]

  function repondre(lettre: string) {
    if (repondu.current) return
    repondu.current = true
    const juste = lettre === q.erreur
    setChoix(lettre)
    const r = [...resultats, { q, juste }]
    setResultats(r)
    db.reponses.add({ id: nouvelId(), question: q.id, regle: q.regle, juste, ms: Math.min(Date.now() - debut.current, SECONDES * 1000), ts: Date.now() })
    // Moins de 5 réponses : un essai, pas une séance.
    if (r.length >= Math.min(5, liste.length)) suivre(`Written Expression : ${r.filter((x) => x.juste).length}/${r.length}`)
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

  if (!q) return <Bilan resultats={resultats} />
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
          <button className="principal" onClick={() => { debut.current = Date.now(); repondu.current = false; setReste(SECONDES); setChoix(null); setI(i + 1) }}>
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

function Bilan({ resultats }: { resultats: { q: Question; juste: boolean }[] }) {
  const ok = resultats.filter((r) => r.juste).length
  const regles = [...new Set(resultats.map((r) => r.q.regle))]
  return (
    <>
      <Entete titre="Bilan" />
      <div className="bloc">
        <p><span className="grand">{ok}</span> sur {resultats.length}</p>
        {regles.map((r) => {
          const x = resultats.filter((y) => y.q.regle === r)
          return <div className="ligne" key={r}><span>{REGLES[r]}</span><span className="nb">{x.filter((y) => y.juste).length} / {x.length}</span></div>
        })}
        <p className="doux" style={{ marginTop: 12 }}>Séance notée au journal.</p>
        <a className="bouton principal" href="#/">Retour à l'accueil</a>
      </div>
    </>
  )
}
