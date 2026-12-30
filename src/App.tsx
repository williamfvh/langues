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

export default function App() {
  const [page = '', ...suite] = useRoute()
  const theme = useLiveQuery(() => lire('theme', 'clair'), [], 'clair')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', theme === 'sombre' ? '#14181b' : '#f7f7f5')
  }, [theme])
  const [action, param, param2] = suite
  return (
    <>
      <main>
        {page === 'reglages' ? <Reglages /> : page === 'anglais' ? (action === 'entrainement' ? <Entrainement n={Number(param) || 10} regle={param2} /> : action === 'seance' ? <SeanceEn key={param} id={param} /> : action === 'hors-app' ? <HorsApp /> : <Anglais />)
          : page === 'espagnol' ? (action === 'seance' ? <SeanceEspagnol key={param} id={param} /> : <Espagnol />)
          : page === 'cartes' ? (action === 'revision' ? <RevisionCartes key={param} langue={param === 'es' ? 'es' : 'en'} /> : <Cartes />)
          : page === 'progres' ? <Progres cible={action} /> : <Aujourdhui />}
      </main>
      <nav aria-label="Principal"><div>
        {ONGLETS.map(([id, nom]) => <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined}>{nom}</a>)}
      </div></nav>
    </>
  )
}
