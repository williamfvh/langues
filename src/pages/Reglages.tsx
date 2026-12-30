import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { jour, lisible } from '../lib/dates'
import { calendrier, JOURS, SANS_CRENEAU, type Creneau } from '../lib/creneaux'
import { ecrire, lire, NOM, type Langue } from '../lib/db'
import { exporter, restaurer, verifier, type Sauvegarde } from '../lib/sauvegarde'
import { Entete } from '../lib/ui'

export default function Reglages() {
  const theme = useLiveQuery(() => lire('theme', 'clair'), [], 'clair')
  const fichier = useRef<HTMLInputElement>(null)
  const [attente, setAttente] = useState<Sauvegarde | null>(null)
  const [message, setMessage] = useState('')

  const creneaux = useLiveQuery(() => lire('creneaux', SANS_CRENEAU), [], SANS_CRENEAU)
  const changer = (l: Langue, c: Partial<Creneau>) => ecrire('creneaux', { ...creneaux, [l]: { ...creneaux[l], ...c } })

  function telecharger(contenu: string, type: string, nom: string) {
    const url = URL.createObjectURL(new Blob([contenu], { type }))
    const a = document.createElement('a')
    a.href = url
    a.download = nom
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  async function sauver() {
    telecharger(JSON.stringify(await exporter(), null, 1), 'application/json', `langues-${jour()}.json`)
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
      <h2>Mes séances</h2>
      <p className="doux">Choisis un moment que tu tiens déjà, par exemple juste après un repas. Conseil : une ou deux fois l'anglais, trois fois l'espagnol.</p>
      {(['en', 'es'] as Langue[]).map((l) => (
        <div key={l} style={{ marginBottom: 16 }}>
          <strong>{NOM[l]}</strong>
          <div className="jours">{JOURS.map((n, i) => {
            const pris = creneaux[l].jours.includes(i)
            return <button key={n} aria-pressed={pris} onClick={() => changer(l, { jours: pris ? creneaux[l].jours.filter((x) => x !== i) : [...creneaux[l].jours, i].sort() })}>{n}</button>
          })}</div>
          <label>Heure<input type="time" value={creneaux[l].heure} onChange={(e) => e.target.value && changer(l, { heure: e.target.value })} /></label>
        </div>
      ))}
      {(creneaux.en.jours.length > 0 || creneaux.es.jours.length > 0) && <>
        <button style={{ width: '100%' }} onClick={() => telecharger(calendrier(creneaux, jour()), 'text/calendar', 'seances-langues.ics')}>Mettre les rappels dans mon calendrier</button>
        <p className="doux" style={{ marginTop: 8 }}>Ouvre le fichier téléchargé avec ton calendrier : c'est lui qui te préviendra, même si l'app est fermée. Si tu changes d'heure ici, supprime les anciens rappels avant d'ajouter les nouveaux.</p>
      </>}
      <h2 style={{ marginTop: 28 }}>Thème</h2>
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
