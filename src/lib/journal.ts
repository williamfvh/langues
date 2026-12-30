import { useEffect, useRef } from 'react'
import { jour } from './dates'
import { db, nouvelId, type Langue, type TypeSeance } from './db'

/**
 * Note une séance au fil de l'eau : elle est au journal même si l'app est fermée avant la fin.
 * Les pauses de plus de 2 min ne comptent pas (téléphone posé, app en arrière-plan).
 */
export function useSuivi(langue: Langue, type: TypeSeance) {
  const r = useRef({ id: nouvelId(), debut: Date.now(), dernier: Date.now(), actif: 0 })
  const bouger = () => {
    const s = r.current, t = Date.now()
    s.actif += Math.min(t - s.dernier, 120_000)
    s.dernier = t
  }
  useEffect(() => {
    // Écrire un long texte sans changer d'écran reste une activité.
    addEventListener('keydown', bouger); addEventListener('pointerdown', bouger)
    return () => { removeEventListener('keydown', bouger); removeEventListener('pointerdown', bouger) }
  }, [])
  return (detail: string) => {
    bouger()
    const s = r.current
    return db.seances.put({ id: s.id, jour: jour(new Date(s.debut)), ts: s.debut, langue, type, minutes: Math.max(1, Math.round(s.actif / 60_000)), detail })
  }
}
