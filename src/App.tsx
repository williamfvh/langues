import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { lire } from './lib/db'
import { useRoute } from './lib/ui'
import { Anglais, Entrainement, HorsApp, SeanceEn } from './pages/Anglais'
import Aujourdhui from './pages/Aujourdhui'
import { Cartes, RevisionCartes } from './pages/Cartes'
import { Espagnol, SeanceEspagnol } from './pages/Espagnol'
import Progres from './pages/Progres'
import Reglages from './pages/Reglages'

const ONGLETS = [['', "Aujourd'hui"], ['cartes', 'Cartes'], ['anglais', 'Anglais'], ['espagnol', 'Espagnol'], ['progres', 'Progrès']]

const TRAITS: Record<string, React.ReactNode> = {
  '': <><circle cx="12" cy="12" r="4.200" /><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700" /></>,
  cartes: <><rect x="3.500" y="7.500" width="13" height="13" rx="2.500" /><path d="M8 4h9.500A3 3 0 0 1 20.500 7v9.500" /></>,
  anglais: <><path d="M9 21 10.300 9h3.400L15 21M7 21h10M9.700 14.500h4.600" /><path d="M10 9V6.500L12 4l2 2.500V9M17.500 6.500 21 5.500M17.500 8.500 21 9.500M6.500 6.500 3 5.500M6.500 8.500 3 9.500" /></>,
  espagnol: <><path d="M9 21 10 11.500h4L15 21M7 21h10" /><path d="M12 10 6 4M12 10l6-6M12 10l-6.500 5M12 10l6.500 5" /></>,
  progres: <><path d="M3 20 9.500 8.500 13 14l2.500-4L21 20Z" /><path d="M9.500 8.500V3.500l4 1.500-4 1.500" /></>,
}
const Icone = ({ id }: { id: string }) => <svg viewBox="0 0 24 24" aria-hidden="true">{TRAITS[id]}</svg>

export default function App() {
  const [page = '', ...suite] = useRoute()
  const theme = useLiveQuery(() => lire('theme', 'clair'), [], 'clair')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', theme === 'sombre' ? '#10152e' : '#ffffff')
  }, [theme])
  const [action, param, param2] = suite
  // Pendant une séance : plus de menu, juste l'exercice.
  const concentre = ['seance', 'entrainement', 'revision'].includes(action)
  const langue = page === 'espagnol' || param === 'es' ? 'es' : page === 'anglais' || param === 'en' ? 'en' : undefined
  return (
    <div data-langue={langue}>
      <main className={concentre ? 'concentre' : ''}>
        {page === 'reglages' ? <Reglages /> : page === 'anglais' ? (action === 'entrainement' ? <Entrainement n={Number(param) || 10} regle={param2} /> : action === 'seance' ? <SeanceEn key={param} id={param} /> : action === 'hors-app' ? <HorsApp /> : <Anglais />)
          : page === 'espagnol' ? (action === 'seance' ? <SeanceEspagnol key={param} id={param} /> : <Espagnol />)
          : page === 'cartes' ? (action === 'revision' ? <RevisionCartes key={param} langue={param === 'es' ? 'es' : 'en'} /> : <Cartes />)
          : page === 'progres' ? <Progres cible={action} /> : <Aujourdhui />}
      </main>
      {!concentre && <nav aria-label="Principal"><div>
        {ONGLETS.map(([id, nom]) => <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined}><Icone id={id} />{nom}</a>)}
      </div></nav>}
    </div>
  )
}
