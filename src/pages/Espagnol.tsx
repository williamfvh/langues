import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, ecrire, lire, nouvelId } from '../lib/db'
import { Escale, etape, Heros, Postale, SCENES } from '../lib/affiche'
import { ajouterCartes, echapper } from '../lib/cartes'
import { Ecouter } from '../lib/ecouter'
import { comparer, consigne, consigneTexte, LECONS, SEUIL, type Lecon } from '../lib/espagnol'
import { useSuivi } from '../lib/journal'
import { melanger, NOM_ES, prochaineEs, SEANCES_ES, SUITES, trousLecon, type SeanceEs, type TrouSuivi, type TypeEs } from '../lib/parcours'
import { Qcm } from '../lib/qcm'
import { Entete } from '../lib/ui'
import { dire, taire } from '../lib/voix'

const LIENS = [
  ['Dreaming Spanish : vidéos par niveau', 'https://www.dreamingspanish.com/'],
  ['Lecturas paso a paso : textes du Cervantes', 'https://cvc.cervantes.es/aula/lecturas/'],
  ['En sintonía con el español : audio A2-B1', 'https://cvc.cervantes.es/ensenanza/ensintonia/'],
  ['Easy Spanish : interviews sous-titrées', 'https://www.youtube.com/@EasySpanish'],
  ['Radio Ambulante : difficile, à garder pour plus tard', 'https://radioambulante.org/'],
]
const DETAIL: Record<TypeEs, string> = {
  regle: 'Explication, 8 phrases à trous, 5 phrases à écrire.',
  ecoute: 'Un texte à écouter puis à lire, et 10 mots du quotidien.',
  melange: '12 phrases mélangées, 2 min à l’oral, puis un court texte.',
}

export function Espagnol() {
  const faites = useLiveQuery(() => lire<string[]>('leconsAcquises', []))
  if (!faites) return null
  const suivante = prochaineEs(faites)
  const ici = etape('es', suivante ? LECONS.indexOf(suivante.lecon) : LECONS.length)
  return (
    <>
      <Heros langue="es" n={ici} titre={suivante ? suivante.lecon.titre : 'Programme terminé'} sur={`Espagnol, ${faites.length} ${faites.length > 1 ? 'séances' : 'séance'} sur ${SEANCES_ES.length}`} />
      <div className="feuille">
      <div>
        <p className="chapeau">{suivante ? `${NOM_ES[suivante.type]}. ${DETAIL[suivante.type]} Environ 20 min.` : 'Reprends la séance de ton choix ci-dessous.'}</p>
        {suivante && <a className="bouton principal" href="#/espagnol/seance">Commencer</a>}
      </div>
      <section>
        <h2>Ton voyage</h2>
        {SCENES.es.map((sc, e) => <div className="escale" key={sc.lieu}>
          <Escale langue="es" n={e} loin={e > ici} />
          <ol className="trajet">{LECONS.map((l, i) => etape('es', i) === e && (
          <li key={l.id} className={SEANCES_ES.every((s) => s.lecon !== l || faites.includes(s.id)) ? 'fait' : l === suivante?.lecon ? 'suite' : ''}>
            <span>{l.titre}</span>
            <div className="trois">{SEANCES_ES.filter((s) => s.lecon === l).map((s) => (
              <a key={s.id} className={faites.includes(s.id) ? 'fait' : s === suivante ? 'suite' : ''} href={`#/espagnol/seance/${s.id}`}>{NOM_ES[s.type]}</a>
            ))}</div>
          </li>
        ))}</ol></div>)}
      </section>
      <section>
        <h2>Écouter plus, sans effort</h2>
        <p className="doux">Dans le bus ou en cuisine. Vise ce que tu comprends presque en entier.</p>
        {LIENS.map(([nom, url]) => <div className="ligne" key={url}><a href={url} target="_blank" rel="noreferrer">{nom}</a></div>)}
      </section>
      </div>
    </>
  )
}

async function marquer(id: string) {
  const f = await lire<string[]>('leconsAcquises', [])
  if (!f.includes(id)) await ecrire('leconsAcquises', [...f, id])
}

export function SeanceEspagnol({ id }: { id?: string }) {
  const [s, setS] = useState<SeanceEs | null>()
  useEffect(() => { lire<string[]>('leconsAcquises', []).then((f) => setS(SEANCES_ES.find((x) => x.id === id) ?? prochaineEs(f))) }, [])
  if (s === undefined) return null
  if (!s) return <><Entete titre="Espagnol" /><p>Programme terminé.</p><a href="#/espagnol">Choisir une séance à refaire</a></>
  return s.type === 'regle' ? <SeanceRegle id={s.id} /> : s.type === 'ecoute' ? <SeanceEcoute s={s} /> : <SeanceMelange s={s} />
}

function Fin({ lecon, children }: { lecon: Lecon; children: React.ReactNode }) {
  return <><Postale langue="es" n={etape('es', LECONS.indexOf(lecon))} titre="Séance terminée">{children}</Postale><p style={{ marginTop: 16 }}><a href="#/">Retour à l'accueil</a></p></>
}

function SeanceEcoute({ s }: { s: SeanceEs }) {
  const x = SUITES[s.lecon.id]
  const [etape, setEtape] = useState<'ecoute' | 'texte' | 'mots' | 'trous' | 'fin'>('ecoute')
  const [comp, setComp] = useState(0)
  const [bilan, setBilan] = useState('')
  const suivre = useSuivi('es', 'espagnol')
  const aller = (e: typeof etape) => { setEtape(e); scrollTo(0, 0) }
  const lignes = x.texte.map((texte) => ({ texte }))
  return (
    <>
      <Entete titre={x.titre} droite={etape !== 'fin' && <a href="#/espagnol">Arrêter</a>} />
      {etape === 'ecoute' && <>
        <p>Écoute sans lire, deux fois au plus, puis réponds.</p>
        <Ecouter langue="es" max={2} vitesse={0.85} lignes={lignes} />
        <Qcm langue="es" items={x.questions.map((q, i) => ({ id: `es:${s.lecon.id}:q${i}`, regle: 'es-comprension', question: q.q, choix: q.choix }))} fini={(n) => { setComp(n); aller('texte') }} />
      </>}
      {etape === 'texte' && <div className="bloc">
        <h2>Lis, écoute, répète</h2>
        <p className="doux">Touche une phrase pour l'entendre, puis dis-la à voix haute.</p>
        <Ecouter langue="es" vitesse={0.95} texte="Tout écouter" lignes={lignes} />
        <div lang="es">{x.texte.map((t) => <button className="phrase" key={t} onClick={() => dire([{ texte: t }], 'es', 0.8)}>{t}</button>)}</div>
        <button className="principal" style={{ marginTop: 14 }} onClick={() => { taire(); aller('mots') }}>Voir les 10 mots</button>
      </div>}
      {etape === 'mots' && <div className="bloc">
        <h2>Lis-les, puis retrouve-les de mémoire</h2>
        {x.mots.map(({ fr, es, dico }) => <div className="ligne" key={fr}><strong lang="es">{dico ?? es}</strong><span style={{ textAlign: 'right' }}>{fr}</span></div>)}
        <button className="principal" style={{ marginTop: 14 }} onClick={() => aller('trous')}>Je les retrouve</button>
      </div>}
      {etape === 'trous' && <Trous liste={x.mots.map(({ fr, es, phrase, dico, indice, autres = [] }, i) => ({ cle: `es:${s.lecon.id}:m${i}`, regle: 'es-vocabulaire', trou: { phrase, reponses: [es, ...autres], explication: `${fr} = ${dico ?? es}` }, aide: indice ?? fr }))} bouton="Terminer" fini={async (n) => {
        const r = await ajouterCartes('es', x.mots.map(({ fr, es, phrase, dico, indice }) => ({ recto: `${echapper(indice ?? fr)}<br><i>${echapper(phrase)}</i>`, verso: echapper(es), note: dico ? echapper(dico) : '' })))
        await marquer(s.id)
        await suivre(`${x.titre} : compréhension ${comp}/${x.questions.length}, mots ${n}/${x.mots.length}`)
        setBilan(`Compréhension ${comp} sur ${x.questions.length}, mots ${n} sur ${x.mots.length}. ${r.ajoutees ? `${r.ajoutees} mots ajoutés à tes cartes : tu les reverras au bon moment.` : ''}`)
        aller('fin')
      }} />}
      {etape === 'fin' && <Fin lecon={s.lecon}><p>{bilan}</p></Fin>}
    </>
  )
}

function SeanceMelange({ s }: { s: SeanceEs }) {
  const x = SUITES[s.lecon.id]
  const [etape, setEtape] = useState<'trous' | 'oral' | 'ecrit' | 'fin'>('trous')
  const [liste, setListe] = useState<TrouSuivi[]>([])
  const [justes, setJustes] = useState(0)
  const [texte, setTexte] = useState('')
  const suivre = useSuivi('es', 'espagnol')
  const aller = (e: typeof etape) => { setEtape(e); scrollTo(0, 0) }
  useEffect(() => {
    db.reponses.toArray().then((r) => setListe(melanger(s.lecon, r)))
    lire<Brouillon | null>('brouillon', null).then((b) => { if (b?.lecon === s.id) setTexte(b.phrases[0] ?? '') })
  }, [])
  return (
    <>
      <Entete titre="Mélange et oral" droite={etape !== 'fin' && <a href="#/espagnol">Arrêter</a>} />
      {etape === 'trous' && liste.length > 0 && <Trous liste={liste} bouton="Passer à l'oral" fini={(n) => { setJustes(n); suivre(`Mélange : ${n}/${liste.length}`); aller('oral') }} />}
      {etape === 'oral' && <div className="bloc">
        <h2>Parle 2 minutes, à voix haute</h2>
        <p>{x.oral}</p>
        <p className="doux">Prépare-toi 1 min sans écrire de phrases. Parle, puis recommence la même chose plus vite. Un mot te manque ? Contourne-le, sans t'arrêter.</p>
        <Chrono />
        <button className="principal" onClick={() => aller('ecrit')}>C'est dit</button>
      </div>}
      {etape === 'ecrit' && <>
        <p>Écris maintenant ce que tu viens de dire, en 5 à 8 phrases.</p>
        <label>{x.oral}<textarea lang="es" rows={9} spellCheck={false} value={texte} onChange={(e) => { setTexte(e.target.value); ecrire('brouillon', { lecon: s.id, phrases: [e.target.value] } satisfies Brouillon) }} /></label>
        <button className="principal" disabled={!texte.trim()} onClick={async () => {
          await db.textes.add({ id: nouvelId(), lecon: s.id, ts: Date.now(), phrases: [texte] })
          await db.reglages.delete('brouillon')
          await marquer(s.id)
          await suivre(`Mélange ${justes}/${liste.length}, oral et texte`)
          aller('fin')
        }}>Terminer la séance</button>
      </>}
      {etape === 'fin' && <Fin lecon={s.lecon}>
        <p>{justes} sur {liste.length} aux phrases mélangées. Celles que tu as ratées reviendront en premier.</p>
        <p>Fais corriger ton texte : copie-le, puis colle-le dans Claude.</p>
        <Copier texte={consigneTexte(s.lecon, x.oral, texte)} />
      </Fin>}
    </>
  )
}

function Chrono() {
  const [fin, setFin] = useState(0)
  const [reste, setReste] = useState(120)
  useEffect(() => {
    if (!fin) return
    const t = setInterval(() => { const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); setReste(r); if (!r) setFin(0) }, 250)
    return () => clearInterval(t)
  }, [fin])
  return <div style={{ marginBottom: 12 }}><p className="grand" role="timer">{Math.floor(reste / 60)}:{String(reste % 60).padStart(2, '0')}</p>
    <button style={{ width: '100%' }} onClick={() => { setReste(120); setFin(fin ? 0 : Date.now() + 120_000) }}>{fin ? 'Arrêter' : 'Lancer 2 min'}</button></div>
}

interface Brouillon { lecon: string; phrases: string[] }

function SeanceRegle({ id }: { id: string }) {
  const [lecon, setLecon] = useState<Lecon>()
  const [brouillon, setBrouillon] = useState<string[]>([])
  // Fixée au départ : valider la leçon ne doit pas la remplacer sous les yeux.
  useEffect(() => {
    (async () => {
      const l = LECONS.find((x) => x.id === id)!
      const b = await lire<Brouillon | null>('brouillon', null)
      setBrouillon(l?.ecrire.map((_, i) => (b?.lecon === l.id ? b.phrases[i] ?? '' : '')) ?? [])
      setLecon(l)
    })()
  }, [])
  if (!lecon) return null
  return <Seance lecon={lecon} brouillon={brouillon} />
}

function Seance({ lecon, brouillon }: { lecon: Lecon; brouillon: string[] }) {
  const [etape, setEtape] = useState<'cours' | 'trous' | 'ecrire' | 'fin'>('cours')
  const [justes, setJustes] = useState(0)
  const [phrases, setPhrases] = useState(brouillon)
  const suivre = useSuivi('es', 'espagnol')
  const acquis = justes / lecon.trous.length >= SEUIL
  const aller = (e: typeof etape) => { setEtape(e); scrollTo(0, 0) }

  async function terminer() {
    await db.textes.add({ id: nouvelId(), lecon: lecon.id, ts: Date.now(), phrases })
    await db.reglages.delete('brouillon')
    if (acquis) await marquer(lecon.id)
    await suivre(`${lecon.titre} : ${justes}/${lecon.trous.length} et 5 phrases`)
    aller('fin')
  }
  return (
    <>
      <Entete titre={lecon.titre} droite={etape !== 'fin' && <a href="#/espagnol">Arrêter</a>} />
      {etape === 'cours' && (
        <div className="bloc lecon">
          <ul>{lecon.explication.map((e) => <li key={e}>{e}</li>)}</ul>
          <button className="principal" onClick={() => aller('trous')}>Passer aux phrases à trous</button>
        </div>
      )}
      {etape === 'trous' && <Trous liste={trousLecon(lecon)} bouton="Passer à l'écriture" fini={(n) => {
        setJustes(n)
        // La séance compte dès ce moment, même sans les phrases.
        suivre(`${lecon.titre} : ${n}/${lecon.trous.length}`)
        aller('ecrire')
      }} />}
      {etape === 'ecrire' && (
        <>
          <p>Trous : <strong className="nb">{justes} sur {lecon.trous.length}</strong>. Maintenant, écris 5 phrases en espagnol.</p>
          {lecon.ecrire.map((c, i) => (
            <label key={c}>{i + 1}. {c}
              <textarea lang="es" spellCheck={false} value={phrases[i]} onChange={(e) => {
                const p = phrases.map((x, k) => (k === i ? e.target.value : x))
                setPhrases(p); ecrire('brouillon', { lecon: lecon.id, phrases: p } satisfies Brouillon)
              }} />
            </label>
          ))}
          <button className="principal" disabled={phrases.some((p) => !p.trim())} onClick={terminer}>Terminer la séance</button>
          <p className="doux" style={{ marginTop: 10 }}>Ton texte est gardé si tu quittes.</p>
        </>
      )}
      {etape === 'fin' && (
        <Fin lecon={lecon}>
            <p>{acquis ? 'Bien. La prochaine séance fait écouter et lire ce point, puis il reviendra dans les mélanges.' : `${justes} sur ${lecon.trous.length} aux trous : ce point revient à la prochaine séance.`}</p>
            <p>Fais corriger tes phrases : copie le texte, puis colle-le dans Claude.</p>
            <Copier texte={consigne(lecon, phrases)} />
        </Fin>
      )}
    </>
  )
}

function Trous({ liste, bouton, fini }: { liste: (TrouSuivi & { aide?: string })[]; bouton: string; fini: (justes: number) => void }) {
  const [i, setI] = useState(0)
  const [saisie, setSaisie] = useState('')
  const [verdict, setVerdict] = useState<ReturnType<typeof comparer> | null>(null)
  const [justes, setJustes] = useState(0)
  const champ = useRef<HTMLInputElement>(null)
  const { trou: t, cle, regle, aide } = liste[i]
  function valider() {
    if (verdict) {
      if (i + 1 === liste.length) return fini(justes)
      setI(i + 1); setSaisie(''); setVerdict(null); champ.current?.focus()
      return
    }
    if (!saisie.trim()) return
    const v = comparer(saisie, t.reponses)
    setVerdict(v)
    db.reponses.add({ id: nouvelId(), question: cle, regle, juste: v === 'juste', ms: 0, ts: Date.now() })
    if (v === 'juste') setJustes(justes + 1)
  }
  return (
    <form className="bloc" onSubmit={(e) => { e.preventDefault(); valider() }}>
      <p className="doux nb">Phrase {i + 1} sur {liste.length}</p>
      {aide && <p><strong>{aide}</strong></p>}
      <p lang="es" style={{ fontSize: '1.2rem' }}>{t.phrase}</p>
      <label>Ta réponse
        <input ref={champ} lang="es" value={saisie} readOnly={!!verdict} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => setSaisie(e.target.value)} />
      </label>
      {!verdict && (
        <div className="accents">{[...'áéíóúñ'].map((c) => (
          <button type="button" key={c} onClick={() => {
            const el = champ.current!, d = el.selectionStart ?? saisie.length, f = el.selectionEnd ?? d
            setSaisie(saisie.slice(0, d) + c + saisie.slice(f))
            requestAnimationFrame(() => { el.focus(); el.setSelectionRange(d + 1, d + 1) })
          }}>{c}</button>
        ))}</div>
      )}
      <div role="status">{verdict && (
        <>
          <p className={verdict === 'juste' ? 'bon' : 'mauvais'}><strong>
            {verdict === 'juste' ? 'Juste' : verdict === 'accent' ? `Presque : l'accent compte. ${t.reponses[0]}` : `Réponse : ${t.reponses[0]}`}
          </strong></p>
          <p>{t.explication}</p>
        </>
      )}</div>
      <button className="principal" disabled={!saisie.trim()}>{!verdict ? 'Valider' : i + 1 < liste.length ? 'Phrase suivante' : bouton}</button>
    </form>
  )
}

function Copier({ texte }: { texte: string }) {
  const [etat, setEtat] = useState('')
  const zone = useRef<HTMLTextAreaElement>(null)
  return (
    <>
      <button className="principal" onClick={async () => {
        try { await navigator.clipboard.writeText(texte); setEtat('Copié. Colle-le dans Claude.') } catch {
          // Hors HTTPS, le presse-papiers moderne est bloqué.
          zone.current!.select()
          setEtat(document.execCommand('copy') ? 'Copié. Colle-le dans Claude.' : 'Copie bloquée : sélectionne le texte ci-dessous.')
        }
      }}>Copier mon texte pour Claude</button>
      <p role="status" className="doux" style={{ marginTop: 8 }}>{etat}</p>
      <details><summary>Voir le texte copié</summary><textarea ref={zone} readOnly value={texte} rows={12} /></details>
    </>
  )
}
