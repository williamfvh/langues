import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { jour } from './dates'
import { DATE_TOEFL, lire } from './db'

export function useRoute(): string[] {
  const [h, setH] = useState(location.hash)
  useEffect(() => {
    const f = () => { setH(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return h.replace(/^#\/?/, '').split('/').filter(Boolean)
}
/** Le jour courant, remis à jour quand on revient sur l'app après minuit. */
export function useJour(): string {
  const [j, setJ] = useState(jour())
  useEffect(() => {
    const f = () => setJ(jour())
    document.addEventListener('visibilitychange', f)
    const t = setInterval(f, 60_000)
    return () => { document.removeEventListener('visibilitychange', f); clearInterval(t) }
  }, [])
  return j
}
export const useTheme = () => useLiveQuery(() => lire('theme', 'clair'), [], document.documentElement.dataset.theme ?? 'clair')
export const useDateToefl = () => useLiveQuery(() => lire('dateToefl', DATE_TOEFL), [], DATE_TOEFL)

export function Entete({ titre, droite }: { titre: string; droite?: React.ReactNode }) {
  return <header className="entete"><h1>{titre}</h1>{droite}</header>
}
/** Anglais ou espagnol, en haut du parcours. */
export function Bascule({ langue }: { langue: 'en' | 'es' }) {
  useEffect(() => { try { localStorage.setItem('parcours', langue === 'en' ? 'anglais' : 'espagnol') } catch { /* navigation privée */ } }, [langue])
  return <div className="onglets" role="group" aria-label="Langue"><a href="#/espagnol" aria-current={langue === 'es' ? 'true' : undefined}>Espagnol</a><a href="#/anglais" aria-current={langue === 'en' ? 'true' : undefined}>Anglais</a></div>
}
export function Barre({ valeur }: { valeur: number }) {
  return <div className="barre" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(0, valeur * 100))}%` }} /></div>
}
