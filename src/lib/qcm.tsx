import { useEffect, useMemo, useRef, useState } from 'react'
import { db, nouvelId } from './db'
import { Barre } from './ui'

/** La bonne réponse est la première de « choix » ; l'affichage les mélange. */
export interface Item { id: string; regle: string; question: React.ReactNode; choix: string[]; explication?: string; avant?: React.ReactNode; apres?: React.ReactNode }

export function Qcm({ items, langue, secondes, surReponse, fini }: { items: Item[]; langue: 'en' | 'es'; secondes?: number; surReponse?: (justes: number, total: number) => void; fini: (justes: number, total: number) => void }) {
  const [i, setI] = useState(0)
  const [choisi, setChoisi] = useState<string | null>(null) // '' si le temps est écoulé
  const [justes, setJustes] = useState(0)
  const [reste, setReste] = useState(secondes ?? 0)
  const debut = useRef(Date.now())
  const verrou = useRef(false)
  const q = items[i]
  const ordre = useMemo(() => q.choix.map((c) => ({ c, h: Math.random() })).sort((a, b) => a.h - b.h).map((x) => x.c), [q])

  function repondre(c: string) {
    if (verrou.current) return
    verrou.current = true
    const juste = c === q.choix[0]
    const n = justes + (juste ? 1 : 0)
    setChoisi(c); setJustes(n)
    db.reponses.add({ id: nouvelId(), question: q.id, regle: q.regle, juste, ms: Date.now() - debut.current, ts: Date.now() })
    surReponse?.(n, i + 1)
  }
  useEffect(() => {
    if (!secondes || choisi !== null) return
    const t = setInterval(() => {
      const s = Math.ceil(secondes - (Date.now() - debut.current) / 1000)
      setReste(Math.max(0, s))
      if (s <= 0) repondre('')
    }, 250)
    return () => clearInterval(t)
  }, [i, choisi])

  return (
    <>
      <div className="nb doux">Question {i + 1} sur {items.length}{secondes && choisi === null ? ` : ${reste} s` : ''}</div>
      <Barre valeur={secondes ? reste / secondes : i / items.length} />
      {q.avant && <div key={q.id}>{q.avant}</div>}
      <div className="bloc">
        <div lang={langue} style={{ fontSize: '1.15rem', marginBottom: 12 }}>{q.question}</div>
        <div className="choix" lang={langue}>
          {ordre.map((c) => (
            <button key={c} disabled={choisi !== null} onClick={() => repondre(c)}
              className={choisi === null ? '' : c === q.choix[0] ? 'bonne' : c === choisi ? 'ratee' : ''}>{c}</button>
          ))}
        </div>
        {choisi !== null && (
          <div role="status" style={{ marginTop: 14 }}>
            <p className={choisi === q.choix[0] ? 'bon' : 'mauvais'}><strong>{choisi === q.choix[0] ? 'Juste' : choisi === '' ? 'Temps écoulé' : 'Non'}</strong></p>
            {q.explication && <p>{q.explication}</p>}
            {q.apres}
            <button className="principal" onClick={() => {
              if (i + 1 === items.length) return fini(justes, items.length)
              verrou.current = false; debut.current = Date.now(); setReste(secondes ?? 0); setChoisi(null); setI(i + 1)
            }}>{i + 1 < items.length ? 'Question suivante' : 'Continuer'}</button>
          </div>
        )}
      </div>
    </>
  )
}
