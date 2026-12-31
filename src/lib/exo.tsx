import { useEffect, useRef } from 'react'
import { useJournee } from './journee'

export const Coche = () => <svg viewBox="0 0 24 24" className="trait" aria-hidden="true"><path d="M5 12.500 10 17.500 19.500 7" /></svg>
export const Croix = () => <svg viewBox="0 0 24 24" className="trait" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" /></svg>

/** Cadre commun à tous les exercices : croix, avancement, contenu, puis l'action toujours au même endroit, en bas. */
export function Etude({ titre, valeur, quitter, droite, large, perte, children }: { titre: string; valeur: number; quitter: string; droite?: React.ReactNode; large?: boolean; perte?: boolean; children: React.ReactNode }) {
  const d = useRef<HTMLDialogElement>(null)
  return (
    <div className={`etude${large ? ' large' : ''}`}>
      <header className="etude-haut">
        <button className="croix" aria-label="Arrêter" onClick={() => (valeur > 0 || perte ? d.current!.showModal() : (location.hash = quitter))}><Croix /></button>
        <div className="avance" role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(valeur * 100)}><i style={{ transform: `scaleX(${Math.max(0.03, Math.min(1, valeur))})` }} /></div>
        {droite}
      </header>
      <h1 className="etude-titre">{titre}</h1>
      {children}
      <dialog ref={d} className="feuillet" onClick={(e) => e.target === d.current && d.current.close()}>
        <div><h2>Arrêter maintenant ?</h2><p>{perte ? 'La section en cours sera perdue, et le test reprendra du début.' : 'Tes réponses sont gardées. Cet exercice reprendra du début.'}</p>
          <button className="principal" onClick={() => d.current!.close()}>Continuer</button>
          <button className="discret" onClick={() => { d.current!.close(); location.hash = quitter }}>Arrêter</button></div>
      </dialog>
    </div>
  )
}

/** Bas de l'écran : le verdict, puis le bouton pour avancer. */
export function Pied({ ton, titre, children, action, suite, desactive }: { ton?: 'bon' | 'mauvais'; titre?: string; children?: React.ReactNode; action?: React.ReactNode; suite?: () => void; desactive?: boolean }) {
  const b = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (ton && suite) b.current?.focus({ preventScroll: true }) }, [ton])
  return (
    <div className={`pied${ton ? ` ${ton}` : ''}`}><div>
      <div role="status">{ton && <div className="verdict"><h2><span className="rond">{ton === 'bon' ? <Coche /> : <Croix />}</span>{titre}</h2>{children}</div>}</div>
      {action && <button ref={b} type={suite ? 'button' : 'submit'} className="principal" disabled={desactive} onClick={suite}>{action}</button>}
    </div></div>
  )
}

/** Fin d'un exercice : l'étape suivante de la journée est à un geste. */
export function Suite() {
  const p = useJournee()
  if (!p) return null
  return p.suivante
    ? <><a className="bouton principal" href={p.suivante.lien}>Suite : {p.suivante.titre.toLowerCase()}, {p.suivante.minutes} min</a><a className="bouton discret" href="#/">Revenir à ma journée</a></>
    : <a className="bouton principal" href="#/">Journée finie, voir le résumé</a>
}
