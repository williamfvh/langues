import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Etude, Pied, Suite } from '../lib/exo'
import { Traduire, TRADUCTIONS } from '../lib/traduire'
import { Trous } from '../lib/trous'
import { db, ecrire, lire, nouvelId } from '../lib/db'
import { Escale, etape, Heros, Postale, SCENES } from '../lib/affiche'
import { ajouterCartes, echapper } from '../lib/cartes'
import { Ecouter } from '../lib/ecouter'
import { consigne, consigneTexte, LECONS, SEUIL, type Lecon } from '../lib/espagnol'
import { useSuivi } from '../lib/journal'
import { melanger, NOM_ES, prochaineEs, SEANCES_ES, SUITES, trousLecon, type SeanceEs, type TrouSuivi, type TypeEs } from '../lib/parcours'
import { Qcm } from '../lib/qcm'
import { Bascule, Entete } from '../lib/ui'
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
      <Bascule langue="es" />
      <div>
        <p className="chapeau">{suivante ? `${NOM_ES[suivante.type]}. ${DETAIL[suivante.type]} Environ 20 min.` : 'Reprends la séance de ton choix ci-dessous.'}</p>
        {suivante && <a className="bouton principal" href="#/espagnol/seance">Commencer</a>}
      </div>
      <section>
        <h2>Ton voyage</h2>
        {SCENES.es.map((sc, e) => {
          const lecons = LECONS.filter((_, i) => etape('es', i) === e), n = SEANCES_ES.filter((x) => lecons.includes(x.lecon) && faites.includes(x.id)).length
          return <details className="escale" key={sc.lieu} open={e === ici}>
            <summary><Escale langue="es" n={e} loin={e > ici} detail={`Niveau visé ${e < 2 ? 'A2' : 'B1'}, ${n === lecons.length * 3 ? 'terminé' : `${n} sur ${lecons.length * 3}`}`} /></summary>
            <ol className="trajet">{lecons.map((l) => {
              const x = SEANCES_ES.filter((q) => q.lecon === l), k = x.filter((q) => faites.includes(q.id)).length, actuelle = l === suivante?.lecon
              return <li key={l.id} className={k === 3 ? 'fait' : actuelle ? 'suite' : ''}>
                <details className="lecon-ligne" open={actuelle}><summary><span>{l.titre}</span><small className="points" role="img" aria-label={`${k} sur 3`}>{x.map((q) => <i key={q.id} className={faites.includes(q.id) ? 'plein' : ''} />)}</small></summary>
                  <div className="trois">{x.map((q) => <a key={q.id} className={faites.includes(q.id) ? 'fait' : q === suivante ? 'suite' : ''} href={`#/espagnol/seance/${q.id}`}>{NOM_ES[q.type]}</a>)}</div>
                </details></li>
            })}</ol>
          </details>
        })}
      </section>
      <section>
        <details className="plus"><summary><h2>Écouter plus, sans effort</h2></summary>
        <p className="doux">Dans le bus ou en cuisine. Vise ce que tu comprends presque en entier.</p>
        {LIENS.map(([nom, url]) => <div className="ligne" key={url}><a href={url} target="_blank" rel="noreferrer">{nom}</a></div>)}
        </details>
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
  return <><Postale langue="es" n={etape('es', LECONS.indexOf(lecon))} titre="Séance terminée">{children}</Postale><div className="apres"><Suite /></div></>
}

function SeanceEcoute({ s }: { s: SeanceEs }) {
  const x = SUITES[s.lecon.id]
  const [etape, setEtape] = useState<'ecoute' | 'texte' | 'mots' | 'trous' | 'fin'>('ecoute')
  const [comp, setComp] = useState(0)
  const [bilan, setBilan] = useState('')
  const suivre = useSuivi('es', 'espagnol')
  const aller = (e: typeof etape) => { setEtape(e); scrollTo(0, 0) }
  const lignes = x.texte.map((texte) => ({ texte }))
  const quitter = '#/espagnol'
  if (etape === 'ecoute') return <Qcm titre="Écoute sans lire, puis réponds" quitter={quitter} langue="es" haut={<div className="haut-ecoute"><Ecouter langue="es" max={2} vitesse={0.85} texte="Écouter" lignes={lignes} /></div>}
    items={x.questions.map((q, i) => ({ id: `es:${s.lecon.id}:q${i}`, regle: 'es-comprension', question: q.q, choix: q.choix }))} fini={(n) => { setComp(n); aller('texte') }} />
  if (etape === 'texte') return (
    <Etude titre={x.titre} valeur={0.4} quitter={quitter}><div className="exo"><div className="exo-corps">
      <p className="doux">Touche une phrase pour l'entendre, puis dis-la à voix haute.</p>
      <Ecouter langue="es" vitesse={0.95} texte="Tout écouter" lignes={lignes} />
      <div lang="es">{x.texte.map((t) => <button className="phrase" key={t} onClick={() => dire([{ texte: t }], 'es', 0.8)}>{t}</button>)}</div>
    </div><Pied action="Voir les 10 mots" suite={() => { taire(); aller('mots') }} /></div></Etude>
  )
  if (etape === 'mots') return (
    <Etude titre="Lis ces 10 mots, tu vas les retrouver de mémoire" valeur={0.6} quitter={quitter}><div className="exo"><div className="exo-corps">
      {x.mots.map(({ fr, es, dico }) => <button className="mot" key={fr} onClick={() => dire([{ texte: dico ?? es }], 'es', 0.85)}><strong lang="es">{dico ?? es}</strong><span>{fr}</span></button>)}
    </div><Pied action="Je les retrouve" suite={() => aller('trous')} /></div></Etude>
  )
  if (etape === 'trous') return <Trous titre="Retrouve le mot" quitter={quitter} liste={x.mots.map(({ fr, es, phrase, dico, indice, autres = [] }, i) => ({ cle: `es:${s.lecon.id}:m${i}`, regle: 'es-vocabulaire', trou: { phrase, reponses: [es, ...autres], explication: `${fr} = ${dico ?? es}` }, aide: indice ?? fr }))} fini={async (n) => {
    const r = await ajouterCartes('es', x.mots.map(({ fr, es, phrase, dico, indice }) => ({ recto: `${echapper(indice ?? fr)}<br><i>${echapper(phrase)}</i>`, verso: echapper(es), note: dico ? echapper(dico) : '' })))
    await marquer(s.id)
    await suivre(`${x.titre} : compréhension ${comp}/${x.questions.length}, mots ${n}/${x.mots.length}`)
    setBilan(`Compréhension ${comp} sur ${x.questions.length}, mots ${n} sur ${x.mots.length}.${r.ajoutees ? ` ${r.ajoutees} mots rejoignent tes cartes.` : ''}`)
    aller('fin')
  }} />
  return <Fin lecon={s.lecon}><p>{bilan}</p></Fin>
}

function SeanceMelange({ s }: { s: SeanceEs }) {
  const x = SUITES[s.lecon.id]
  const [etape, setEtape] = useState<'trous' | 'traduire' | 'oral' | 'ecrit' | 'fin'>('trous')
  const [liste, setListe] = useState<TrouSuivi[]>([])
  const [justes, setJustes] = useState(0)
  const [traduites, setTraduites] = useState(0)
  const [texte, setTexte] = useState('')
  const suivre = useSuivi('es', 'espagnol')
  const aller = (e: typeof etape) => { setEtape(e); scrollTo(0, 0) }
  useEffect(() => {
    db.reponses.toArray().then((r) => setListe(melanger(s.lecon, r)))
    lire<Brouillon | null>('brouillon', null).then((b) => { if (b?.lecon === s.id) setTexte(b.phrases[0] ?? '') })
  }, [])
  const quitter = '#/espagnol'
  if (etape === 'trous') return liste.length ? <Trous titre="Complète la phrase" quitter={quitter} liste={liste} fini={(n) => { setJustes(n); suivre(`Mélange : ${n}/${liste.length}`); aller('traduire') }} /> : null
  if (etape === 'traduire') return <Traduire quitter={quitter} base={0.42} liste={TRADUCTIONS.filter((t) => t.lecon === s.lecon.id)} fini={(n) => { setTraduites(n); aller('oral') }} />
  if (etape === 'oral') return (
    <Etude titre="Parle 2 minutes, à voix haute" valeur={0.6} quitter={quitter}><div className="exo"><div className="exo-corps">
      <p className="enonce">{x.oral}</p>
      <Chrono />
      <p className="doux">Prépare-toi 1 min sans écrire de phrases. Parle, puis recommence plus vite. Un mot te manque ? Contourne-le, sans t'arrêter.</p>
    </div><Pied action="C'est dit" suite={() => aller('ecrit')} /></div></Etude>
  )
  if (etape === 'ecrit') return (
    <Etude titre="Écris ce que tu viens de dire" valeur={0.8} quitter={quitter}><form className="exo" onSubmit={async (e) => {
      e.preventDefault()
      await db.textes.add({ id: nouvelId(), lecon: s.id, ts: Date.now(), phrases: [texte] })
      await db.reglages.delete('brouillon')
      await marquer(s.id)
      await suivre(`Mélange ${justes}/${liste.length}, oral et texte`)
      aller('fin')
    }}><div className="exo-corps">
      <label>{x.oral} En 5 à 8 phrases.<textarea lang="es" rows={9} spellCheck={false} value={texte} onChange={(e) => { setTexte(e.target.value); ecrire('brouillon', { lecon: s.id, phrases: [e.target.value] } satisfies Brouillon) }} /></label>
      <p className="doux">Ton texte est gardé si tu quittes.</p>
    </div><Pied action="Terminer la séance" desactive={!texte.trim()} /></form></Etude>
  )
  return <Fin lecon={s.lecon}>
    <p>{justes} sur {liste.length} aux phrases mélangées, {traduites} sur 3 en traduction. Les ratées reviendront en premier.</p>
    <p>Fais corriger ton texte : copie-le, puis colle-le dans Claude.</p>
    <Copier texte={consigneTexte(s.lecon, x.oral, texte)} />
  </Fin>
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
  const quitter = '#/espagnol'
  if (etape === 'cours') return (
    <Etude titre={lecon.titre} valeur={0} quitter={quitter}><div className="exo"><div className="exo-corps lecon"><ul>{lecon.explication.map((e) => <li key={e}>{e}</li>)}</ul></div>
      <Pied action="J'ai lu, je m'entraîne" suite={() => aller('trous')} /></div></Etude>
  )
  if (etape === 'trous') return <Trous titre="Complète la phrase" quitter={quitter} liste={trousLecon(lecon)} fini={(n) => {
    setJustes(n)
    // La séance compte dès ce moment, même sans les phrases.
    suivre(`${lecon.titre} : ${n}/${lecon.trous.length}`)
    aller('ecrire')
  }} />
  if (etape === 'ecrire') return (
    <Etude titre="À toi : 5 phrases en espagnol" valeur={0.7} quitter={quitter}><form className="exo" onSubmit={(e) => { e.preventDefault(); terminer() }}><div className="exo-corps">
      {lecon.ecrire.map((c, i) => (
        <label key={c}>{i + 1}. {c}
          <textarea lang="es" spellCheck={false} value={phrases[i]} onChange={(e) => {
            const p = phrases.map((x, k) => (k === i ? e.target.value : x))
            setPhrases(p); ecrire('brouillon', { lecon: lecon.id, phrases: p } satisfies Brouillon)
          }} />
        </label>
      ))}
      <p className="doux">Ton texte est gardé si tu quittes.</p>
    </div><Pied action="Terminer la séance" desactive={phrases.some((p) => !p.trim())} /></form></Etude>
  )
  return (
    <Fin lecon={lecon}>
      <p>{acquis ? 'Ce point est acquis pour aujourd’hui. La prochaine séance te le fait écouter et lire.' : `${justes} sur ${lecon.trous.length} aux trous : ce point revient à la prochaine séance.`}</p>
      <p>Fais corriger tes phrases : copie le texte, puis colle-le dans Claude.</p>
      <Copier texte={consigne(lecon, phrases)} />
    </Fin>
  )
}

function Copier({ texte }: { texte: string }) {
  const [etat, setEtat] = useState('')
  const zone = useRef<HTMLTextAreaElement>(null)
  return (
    <>
      <button style={{ width: '100%' }} onClick={async () => {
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
