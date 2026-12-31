import { Component } from 'react'
import { jour } from './dates'
import { exporter } from './sauvegarde'

export async function telecharger() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(await exporter())], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url; a.download = `langues-${jour()}.json`; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
/** Si un écran plante : un message et une sortie, au lieu d'une page blanche. */
export class Secours extends Component<{ children: React.ReactNode }, { erreur: Error | null }> {
  state = { erreur: null as Error | null }
  static getDerivedStateFromError(erreur: Error) { return { erreur } }
  render() {
    if (!this.state.erreur) return this.props.children
    return <main><h1>Cet écran a planté</h1><p>Ta progression est toujours sur l'appareil. Recharge l'app ; si ça recommence, télécharge une sauvegarde.</p>
      <p className="doux">Détail : {this.state.erreur.message}</p>
      <div className="apres"><button className="principal" onClick={() => { location.hash = '#/'; location.reload() }}>Recharger</button><button onClick={() => telecharger()}>Télécharger une sauvegarde</button></div></main>
  }
}
