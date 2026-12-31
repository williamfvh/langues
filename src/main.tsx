import { createRoot } from 'react-dom/client'
import '@fontsource-variable/jost/wght.css'
import '@fontsource-variable/hanken-grotesk/wght.css'
import App from './App'
import { Secours } from './lib/secours'
import './styles.css'

createRoot(document.getElementById('root')!).render(<Secours><App /></Secours>)

// Demande au navigateur de ne pas effacer les données quand l'appareil manque de place.
navigator.storage?.persist?.()
