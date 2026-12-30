import { useEffect, useState } from 'react'
import { dire, taire, type Ligne } from './voix'

export const SANS_VOIX = "La voix n'a pas marché sur cet appareil. Ajoute cette langue dans ses réglages (Synthèse vocale). En attendant, voici le texte."

/** Bouton d'écoute. « max » limite le nombre d'écoutes, comme au test. */
export function Ecouter({ lignes, langue, max, vitesse = 1, texte = 'Écouter', surFin }: { lignes: Ligne[]; langue: 'en' | 'es'; max?: number; vitesse?: number; texte?: string; surFin?: () => void }) {
  const [n, setN] = useState(0)
  const [enCours, setEnCours] = useState(false)
  const [absente, setAbsente] = useState(false)
  useEffect(() => taire, [])
  const epuise = max !== undefined && n >= max && !enCours
  return (
    <div style={{ marginBottom: 14 }}>
      <button style={{ width: '100%' }} disabled={epuise} onClick={async () => {
        if (enCours) { taire(); setEnCours(false); return }
        setEnCours(true); setN(n + 1)
        const ok = await dire(lignes, langue, vitesse)
        setEnCours(false)
        if (!ok) setAbsente(true)
        surFin?.()
      }}>{enCours ? 'Arrêter la lecture' : epuise ? 'Écoute terminée' : n ? 'Réécouter' : texte}</button>
      {absente && <div className="alerte" style={{ marginTop: 10 }}><p>{SANS_VOIX}</p><p lang={langue}>{lignes.map((l) => l.texte).join(' ')}</p></div>}
    </div>
  )
}
