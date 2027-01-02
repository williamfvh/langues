import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { ecrire, lire } from './lib/db'
import { corrigerTout } from './lib/corriger'
import { useJournee } from './lib/journee'
import { renouveler } from './lib/renouveler'
import { useJour, useRoute } from './lib/ui'
import { Anglais, Entrainement, HorsApp, SeanceEn } from './pages/Anglais'
import Aujourdhui from './pages/Aujourdhui'
import { Cartes, RevisionCartes } from './pages/Cartes'
import { Espagnol, SeanceEspagnol } from './pages/Espagnol'
import { ControleSemaine, Erreurs } from './pages/Erreurs'
import { TestBlancCourt } from './pages/TestBlanc'
import Progres from './pages/Progres'
import Reglages from './pages/Reglages'

const ONGLETS = [['', "Aujourd'hui"], ['parcours', 'Parcours'], ['cartes', 'Cartes'], ['progres', 'Progrès']]

const TRAITS: Record<string, React.ReactNode> = {
  '': <><circle cx="12" cy="12" r="4.200" /><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700" /></>,
  cartes: <><rect x="3.500" y="7.500" width="13" height="13" rx="2.500" /><path d="M8 4h9.500A3 3 0 0 1 20.500 7v9.500" /></>,
  parcours: <><circle cx="6" cy="18.500" r="2.500" /><circle cx="18" cy="5.500" r="2.500" /><path d="M8.500 18.500H16a3.500 3.500 0 0 0 0-7H8a3.500 3.500 0 0 1 0-6h7.500" /></>,
  progres: <><path d="M3 20 9.500 8.500 13 14l2.500-4L21 20Z" /><path d="M9.500 8.500V3.500l4 1.500-4 1.500" /></>,
}
const lireParcours = () => { try { return localStorage.getItem('parcours') ?? 'espagnol' } catch { return 'espagnol' } }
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
  const concentre = ['seance', 'entrainement', 'revision'].includes(action) || page === 'erreurs' || page === 'controle' || page === 'test'
  const langue = page === 'espagnol' || param === 'es' || (page === 'erreurs' && action === 'es') ? 'es' : page === 'anglais' || page === 'test' || param === 'en' || (page === 'erreurs' && action === 'en') ? 'en' : undefined
  const dernier = page === 'anglais' || page === 'espagnol' ? page : lireParcours()
  const j = useJour(), p = useJournee(), afaire = p?.etapes.filter((e) => !e.fait).length
  // Chaque jour, à l'ouverture : de nouveaux mots.
  useEffect(() => { renouveler(j) }, [j])
  // Textes écrits sans connexion : corrigés dès que possible.
  useEffect(() => { corrigerTout(); addEventListener('online', corrigerTout); return () => removeEventListener('online', corrigerTout) }, [])
  // La notification n'annonce le contrôle que s'il est vraiment proposé.
  useEffect(() => { if (p) ecrire('controlePret', p.controlable) }, [p?.controlable])
  useEffect(() => { if (afaire !== undefined) (afaire ? navigator.setAppBadge?.(afaire) : navigator.clearAppBadge?.())?.catch(() => {}) }, [afaire])
  const occupe = useRef(concentre); occupe.current = concentre
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker, connu = !!sw.controller
    // Nouvelle version installée : on recharge, sauf au milieu d'un exercice.
    let attend = false
    const recharger = () => { if (occupe.current) attend = true; else location.reload() }
    const change = () => { if (connu) recharger() }
    const page = () => { if (attend) setTimeout(() => { if (!occupe.current) location.reload() }, 0) }
    const message = (e: MessageEvent) => { if (typeof e.data?.aller === 'string' && e.data.aller.startsWith('#/')) location.hash = e.data.aller }
    sw.addEventListener('controllerchange', change); sw.addEventListener('message', message); addEventListener('hashchange', page)
    return () => { sw.removeEventListener('controllerchange', change); sw.removeEventListener('message', message); removeEventListener('hashchange', page) }
  }, [])
  return (
    <div data-langue={langue}>
      <main className={concentre ? 'concentre' : ''}>
        {page === 'reglages' ? <Reglages /> : page === 'erreurs' ? <Erreurs key={action} langue={action === 'es' ? 'es' : 'en'} /> : page === 'controle' ? <ControleSemaine /> : page === 'test' ? <TestBlancCourt /> : page === 'anglais' ? (action === 'entrainement' ? <Entrainement n={Number(param) || 10} regle={param2} /> : action === 'seance' ? <SeanceEn key={param} id={param} /> : action === 'hors-app' ? <HorsApp /> : <Anglais />)
          : page === 'espagnol' ? (action === 'seance' ? <SeanceEspagnol key={param} id={param} /> : <Espagnol />)
          : page === 'cartes' ? (action === 'revision' ? <RevisionCartes key={param} langue={param === 'es' ? 'es' : 'en'} /> : <Cartes />)
          : page === 'progres' ? <Progres cible={action} /> : <Aujourdhui />}
      </main>
      {!concentre && <nav aria-label="Principal"><div>
        {ONGLETS.map(([id, nom]) => <a key={id} href={`#/${id === 'parcours' ? dernier : id}`} aria-current={page === id || (id === 'parcours' && (page === 'anglais' || page === 'espagnol')) ? 'page' : undefined}><Icone id={id} />{nom}</a>)}
      </div></nav>}
    </div>
  )
}
