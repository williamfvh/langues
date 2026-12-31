import { useEffect, useMemo, useRef, useState } from 'react'
import { db, nouvelId } from './db'
import { Etude, Pied } from './exo'
import { Chrono } from './serie'
import { jouer } from './sons'

/** La bonne réponse est la première de « choix » ; l'affichage les mélange. */
export interface Item { id: string; regle: string; question: React.ReactNode; choix: string[]; explication?: string; avant?: React.ReactNode; apres?: React.ReactNode; rate?: () => void }

export function Qcm({ titre, items, langue, quitter, secondes, haut, surReponse, fini }: { titre: string; items: Item[]; langue: 'en' | 'es'; quitter: string; secondes?: number; haut?: React.ReactNode; surReponse?: (justes: number, total: number) => void; fini: (justes: number, total: number) => void }) {
  const [file, setFile] = useState(() => items.map((q) => ({ q, bis: false })))
  const [i, setI] = useState(0)
  const [choisi, setChoisi] = useState<string | null>(null) // '' si le temps est écoulé
  const [reste, setReste] = useState(secondes ?? 0)
  const justes = useRef(0)
  const debut = useRef(Date.now())
  const verrou = useRef(false)
  const { q, bis } = file[i]
  const ordre = useMemo(() => q.choix.map((c) => ({ c, h: Math.random() })).sort((a, b) => a.h - b.h).map((x) => x.c), [i])
  const juste = choisi === q.choix[0]

  function repondre(c: string) {
    if (verrou.current) return
    verrou.current = true
    const ok = c === q.choix[0]
    if (!bis) {
      if (ok) justes.current++
      db.reponses.add({ id: nouvelId(), question: q.id, regle: q.regle, juste: ok, ms: Date.now() - debut.current, ts: Date.now() })
      surReponse?.(justes.current, i + 1)
      // Les dialogues ne se réécoutent pas : inutile de reposer la question juste après la correction.
      if (!ok) { q.rate?.(); if (!q.avant) setFile([...file, { q, bis: true }]) }
    }
    jouer(ok ? 'juste' : 'faux'); setChoisi(c)
  }
  useEffect(() => {
    if (!secondes || choisi !== null || bis) return
    const t = setInterval(() => {
      const s = Math.ceil(secondes - (Date.now() - debut.current) / 1000)
      setReste(Math.max(0, s))
      if (s <= 0) repondre('')
    }, 250)
    return () => clearInterval(t)
  }, [i, choisi])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= ordre.length && !e.ctrlKey && !e.metaKey) repondre(ordre[n - 1]) }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  return (
    <Etude titre={bis ? 'On la reprend' : titre} valeur={(i + (choisi !== null ? 1 : 0)) / file.length} quitter={quitter} large={!!haut} droite={secondes && choisi === null && !bis ? <Chrono reste={reste} /> : undefined}>
      <div className={haut ? 'exo avec-texte' : 'exo'}>
        {haut}
        <div className="exo-corps" key={i}>
          {q.avant && <div>{q.avant}</div>}
          <p lang={langue} className="enonce">{q.question}</p>
          <div className="choix" lang={langue}>{ordre.map((c, k) => (
            <button key={c} disabled={choisi !== null} onClick={() => repondre(c)} className={choisi === null ? '' : c === q.choix[0] ? 'bonne' : c === choisi ? 'ratee' : 'eteinte'}><kbd aria-hidden="true">{k + 1}</kbd><span>{c}</span></button>
          ))}</div>
          {choisi !== null && q.apres}
        </div>
        <Pied ton={choisi !== null ? (juste ? 'bon' : 'mauvais') : undefined} titre={juste ? 'Juste' : choisi === '' ? 'Temps écoulé' : 'Pas cette fois'} action={choisi !== null ? 'Continuer' : undefined}
          suite={() => {
            if (i + 1 === file.length) return fini(justes.current, items.length)
            verrou.current = false; debut.current = Date.now(); setReste(secondes ?? 0); setChoisi(null); setI(i + 1)
          }}>
          {!juste && <p lang={langue}><strong>{q.choix[0]}</strong></p>}
          {q.explication && <p>{q.explication}</p>}
        </Pied>
      </div>
    </Etude>
  )
}
