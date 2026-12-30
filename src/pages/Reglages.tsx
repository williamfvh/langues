import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { jour, lisible } from '../lib/dates'
import { ecrire, lire } from '../lib/db'
import { exporter, restaurer, verifier, type Sauvegarde } from '../lib/sauvegarde'
import { Entete } from '../lib/ui'

export default function Reglages() {
  const theme = useLiveQuery(() => lire('theme', 'clair'), [], 'clair')
  const fichier = useRef<HTMLInputElement>(null)
  const [attente, setAttente] = useState<Sauvegarde | null>(null)
  const [message, setMessage] = useState('')

  async function sauver() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exporter(), null, 1)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `langues-${jour()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMessage('Sauvegarde téléchargée.')
  }
  async function choisir(f?: File) {
    if (!f) return
    try { setAttente(verifier(await f.text())); setMessage('') } catch (e) { setAttente(null); setMessage((e as Error).message) }
    fichier.current!.value = ''
  }
  return (
    <>
      <Entete titre="Réglages" droite={<a href="#/">Retour</a>} />
      <h2>Thème</h2>
      <div className="onglets">
        {['clair', 'sombre'].map((t) => <button key={t} aria-pressed={theme === t} onClick={() => ecrire('theme', t)}>{t === 'clair' ? 'Clair' : 'Sombre'}</button>)}
      </div>
      <section>
        <h2>Sauvegarde</h2>
        <p className="doux">Tes données sont seulement sur cet appareil. Exporte-les de temps en temps, et avant de changer de téléphone.</p>
        <div className="rangee">
          <button onClick={sauver}>Exporter</button>
          <button onClick={() => fichier.current!.click()}>Importer</button>
        </div>
        <input ref={fichier} type="file" accept=".json,application/json" hidden onChange={(e) => choisir(e.target.files?.[0])} />
        {attente && (
          <div className="alerte" style={{ marginTop: 14 }}>
            <p>Sauvegarde du {lisible(jour(new Date(attente.date)))} : {attente.donnees.cartes.length} cartes, {attente.donnees.seances.length} entrées de journal. Elle remplacera toutes les données de cet appareil.</p>
            <div className="rangee" style={{ marginTop: 12 }}>
              <button onClick={() => setAttente(null)}>Annuler</button>
              <button onClick={async () => { await restaurer(attente); setAttente(null); setMessage('Données restaurées.') }}>Remplacer</button>
            </div>
          </div>
        )}
        <p role="status" style={{ marginTop: 14 }}>{message}</p>
      </section>
    </>
  )
}
