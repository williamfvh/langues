import { useState } from 'react'
import brut from '../data/traductions.txt?raw'
import { ajouterCartes, echapper } from './cartes'
import { db, nouvelId } from './db'
import { comparer } from './espagnol'
import { Etude, Pied } from './exo'
import { jouer } from './sons'
import { dire } from './voix'

export interface Phrase { cle: string; lecon: string; fr: string; es: string; autres: string[] }
export const TRADUCTIONS: Phrase[] = brut.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
  const [lecon = '', fr = '', es = '', autres = ''] = l.split('|').map((x) => x.trim())
  return { cle: `tr:${fr}`, lecon, fr, es, autres: autres.split(';').map((x) => x.trim()).filter(Boolean) }
})
const nu = (t: string) => t.replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim()
export const verifierPhrase = (saisie: string, p: Phrase) => comparer(nu(saisie), [p.es, ...p.autres].map(nu))

/** Traduire vers l'espagnol. Une phrase a plusieurs bonnes versions : si la tienne diffère du modèle, c'est toi qui juges. */
export function Traduire({ liste, quitter, base, fini }: { liste: Phrase[]; quitter: string; base: number; fini: (justes: number) => void }) {
  const [i, setI] = useState(0)
  const [saisie, setSaisie] = useState('')
  const [verdict, setVerdict] = useState<ReturnType<typeof comparer> | null>(null)
  const [justes, setJustes] = useState(0)
  const p = liste[i]
  async function noter(juste: boolean) {
    await db.reponses.add({ id: nouvelId(), question: p.cle, regle: 'es-traduction', juste, ms: 0, ts: Date.now() })
    if (!juste) await ajouterCartes('es', [{ recto: `Traduis :<br>${echapper(p.fr)}`, verso: echapper(p.es), note: p.autres.length ? `Aussi : ${echapper(p.autres.join(' / '))}` : '' }])
    const n = justes + Number(juste)
    if (i + 1 === liste.length) return fini(n)
    setJustes(n); setI(i + 1); setSaisie(''); setVerdict(null)
  }
  return (
    <Etude titre="Traduis en espagnol" valeur={base + (i / liste.length) * 0.15} quitter={quitter}>
      <form className="exo" onSubmit={(e) => { e.preventDefault(); if (verdict || !saisie.trim()) return; const v = verifierPhrase(saisie, p); if (v === 'juste') jouer('juste'); setVerdict(v) }}>
        <div className="exo-corps" key={i}><p className="enonce">{p.fr}</p>
          <textarea aria-label="Ta traduction" lang="es" rows={3} spellCheck={false} autoCapitalize="none" autoFocus readOnly={!!verdict} value={saisie} onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form!.requestSubmit() } }} /></div>
        {verdict === null ? <Pied action="Vérifier" desactive={!saisie.trim()} />
          : verdict === 'juste' ? <Pied ton="bon" titre="Juste" action="Continuer" suite={() => noter(true)}><p lang="es">{p.es}</p><Son t={p.es} /></Pied>
          : <div className="pied"><div><div role="status" className="verdict"><h2>{verdict === 'accent' ? "Presque : c'est l'accent" : 'Compare avec le modèle'}</h2>
            <p lang="es" className="enonce" style={{ marginBottom: 8 }}>{p.es}</p>{p.autres.length > 0 && <p className="doux" lang="es">{p.autres.join(' / ')}</p>}<Son t={p.es} /></div>
            <div className="rangee"><button type="button" onClick={() => noter(false)}>À revoir</button>{verdict === 'faux' && <button type="button" onClick={() => noter(true)}>La mienne est juste aussi</button>}</div></div></div>}
      </form>
    </Etude>
  )
}
const Son = ({ t }: { t: string }) => <button type="button" className="lien" onClick={() => dire([{ texte: t }], 'es', 0.9)}>Écouter la phrase</button>
