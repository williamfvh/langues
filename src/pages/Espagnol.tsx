import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, ecrire, lire, nouvelId } from '../lib/db'
import { comparer, consigne, LECONS, prochaine, SEUIL, type Lecon } from '../lib/espagnol'
import { useSuivi } from '../lib/journal'
import { Entete } from '../lib/ui'

export function Espagnol() {
  const acquises = useLiveQuery(() => lire<string[]>('leconsAcquises', []))
  if (!acquises) return null
  const suivante = prochaine(acquises)
  return (
    <>
      <Entete titre="Espagnol" />
      <div className="bloc">
        <h2>{suivante ? suivante.titre : 'Programme terminé'}</h2>
        <p>{suivante ? 'Explication, 8 phrases à trous, 5 phrases à écrire. Environ 20 min.' : 'Reprends la leçon de ton choix ci-dessous.'}</p>
        {suivante && <a className="bouton principal" href="#/espagnol/seance">Commencer</a>}
      </div>
      <section>
        <h2>Programme</h2>
        {LECONS.map((l) => (
          <div className="ligne" key={l.id}>
            <span>{l.point}. {l.titre}</span>
            {acquises.includes(l.id) ? <a className="lien" href={`#/espagnol/seance/${l.id}`} style={{ whiteSpace: 'nowrap' }}>Refaire</a> : l === suivante ? <span className="doux">En cours</span> : null}
          </div>
        ))}
      </section>
    </>
  )
}

interface Brouillon { lecon: string; phrases: string[] }

export function SeanceEspagnol({ id }: { id?: string }) {
  const [lecon, setLecon] = useState<Lecon | null>()
  const [brouillon, setBrouillon] = useState<string[]>([])
  // Fixée au départ : valider la leçon ne doit pas la remplacer sous les yeux.
  useEffect(() => {
    (async () => {
      const l = LECONS.find((x) => x.id === id) ?? prochaine(await lire<string[]>('leconsAcquises', []))
      const b = await lire<Brouillon | null>('brouillon', null)
      setBrouillon(l?.ecrire.map((_, i) => (b?.lecon === l.id ? b.phrases[i] ?? '' : '')) ?? [])
      setLecon(l)
    })()
  }, [])
  if (lecon === undefined) return null
  if (!lecon) return <><Entete titre="Espagnol" /><p>Programme terminé.</p><a href="#/espagnol">Choisir une leçon à refaire</a></>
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
    if (acquis) {
      const a = await lire<string[]>('leconsAcquises', [])
      if (!a.includes(lecon.id)) await ecrire('leconsAcquises', [...a, lecon.id])
    }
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
      {etape === 'trous' && <Trous lecon={lecon} fini={(n) => {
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
        <>
          <div className="bloc">
            <h2>Séance notée au journal</h2>
            <p>{acquis ? 'Point acquis : la prochaine séance passe au suivant.' : `${justes} sur ${lecon.trous.length} aux trous : ce point revient à la prochaine séance.`}</p>
            <p>Fais corriger tes phrases : copie le texte, puis colle-le dans Claude.</p>
            <Copier texte={consigne(lecon, phrases)} />
          </div>
          <p style={{ marginTop: 16 }}><a href="#/">Retour à l'accueil</a></p>
        </>
      )}
    </>
  )
}

function Trous({ lecon, fini }: { lecon: Lecon; fini: (justes: number) => void }) {
  const [i, setI] = useState(0)
  const [saisie, setSaisie] = useState('')
  const [verdict, setVerdict] = useState<ReturnType<typeof comparer> | null>(null)
  const [justes, setJustes] = useState(0)
  const champ = useRef<HTMLInputElement>(null)
  const t = lecon.trous[i]
  function valider() {
    if (verdict) {
      if (i + 1 === lecon.trous.length) return fini(justes)
      setI(i + 1); setSaisie(''); setVerdict(null); champ.current?.focus()
      return
    }
    if (!saisie.trim()) return
    const v = comparer(saisie, t.reponses)
    setVerdict(v)
    if (v === 'juste') setJustes(justes + 1)
  }
  return (
    <form className="bloc" onSubmit={(e) => { e.preventDefault(); valider() }}>
      <p className="doux nb">Phrase {i + 1} sur {lecon.trous.length}</p>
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
      <button className="principal" disabled={!saisie.trim()}>{!verdict ? 'Valider' : i + 1 < lecon.trous.length ? 'Phrase suivante' : 'Passer à l’écriture'}</button>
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
