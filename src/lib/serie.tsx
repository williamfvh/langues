import { useEffect, useRef, useState } from 'react'
import { db, nouvelId } from './db'
import { Etude, Pied } from './exo'
import { carteEcrit } from './renouveler'
import { jouer } from './sons'
import { decouper, fautif, REGLES, SECONDES, type Question } from './written'

export interface Resultat { q: Question; juste: boolean }

export const Chrono = ({ reste }: { reste: number }) => <span className={`chrono nb${reste <= 10 ? ' presse' : ''}`} role="timer" aria-label={`${reste} secondes`}>{reste}</span>

/** Trouver la partie fausse, 37 s par question comme au test. Une question ratée revient à la fin, sans chrono. */
export function Serie({ liste, quitter, muet, surReponse, fini }: { liste: Question[]; quitter: string; muet?: boolean; surReponse?: (justes: number, total: number) => void; fini: (r: Resultat[]) => void }) {
  const [file, setFile] = useState(() => liste.map((q) => ({ q, bis: false })))
  const [i, setI] = useState(0)
  const [choix, setChoix] = useState<string | null>(null) // lettre, ou '-' si le temps est écoulé
  const [reste, setReste] = useState(SECONDES)
  const resultats = useRef<Resultat[]>([])
  const debut = useRef(Date.now())
  const verrou = useRef(false)
  const { q, bis } = file[i]
  const juste = choix === q.erreur

  function avancer() {
    if (i + 1 === file.length) return fini(resultats.current)
    debut.current = Date.now(); verrou.current = false; setReste(SECONDES); setChoix(null); setI(i + 1)
  }
  function repondre(lettre: string) {
    if (verrou.current) return
    verrou.current = true
    const ok = lettre === q.erreur
    if (!bis) {
      const r = resultats.current = [...resultats.current, { q, juste: ok }]
      db.reponses.add({ id: nouvelId(), question: q.id, regle: q.regle, juste: ok, ms: Math.min(Date.now() - debut.current, SECONDES * 1000), ts: Date.now() })
      surReponse?.(r.filter((x) => x.juste).length, r.length)
      if (!ok) { carteEcrit(q); if (!muet) setFile([...file, { q, bis: true }]) }
    }
    if (muet) return avancer()
    jouer(ok ? 'juste' : 'faux'); setChoix(lettre)
  }
  useEffect(() => {
    if (choix || bis) return
    const t = setInterval(() => {
      const s = Math.ceil(SECONDES - (Date.now() - debut.current) / 1000)
      setReste(Math.max(0, s))
      if (s <= 0) repondre('-')
    }, 250)
    return () => clearInterval(t)
  }, [i, choix])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const l = e.key.toUpperCase(); if (l.length === 1 && 'ABCD'.includes(l) && !e.ctrlKey && !e.metaKey) repondre(l) }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  return (
    <Etude titre={bis ? 'On la reprend' : 'Touche la partie fausse'} valeur={(i + (choix ? 1 : 0)) / file.length} quitter={quitter} droite={!choix && !bis ? <Chrono reste={reste} /> : undefined}>
      <div className="exo">
        <div className="exo-corps question" lang="en" key={i}>
          {decouper(q.phrase).map((m, k) => m.lettre
            ? <button key={k} disabled={!!choix} onClick={() => repondre(m.lettre!)} className={choix ? (m.lettre === q.erreur ? 'bonne' : m.lettre === choix ? 'ratee' : '') : ''} aria-label={`${m.lettre} : ${m.texte}`}>{m.texte}<span aria-hidden="true">{m.lettre}</span></button>
            : <span key={k}>{m.texte}</span>)}
        </div>
        <Pied ton={choix ? (juste ? 'bon' : 'mauvais') : undefined} titre={juste ? 'Juste' : choix === '-' ? `Temps écoulé : c'était ${q.erreur}` : `C'était ${q.erreur}`} action={choix ? 'Continuer' : undefined} suite={avancer}>
          <p lang="en" className="corrige"><s>{fautif(q)}</s> {q.correction.startsWith('(') ? <span lang="fr">{q.correction}</span> : <strong>{q.correction}</strong>}</p>
          <p>{q.explication}</p>
          <p className="petit">{REGLES[q.regle]}{!juste && !bis ? '. Ajoutée à tes cartes.' : ''}</p>
        </Pied>
      </div>
    </Etude>
  )
}
