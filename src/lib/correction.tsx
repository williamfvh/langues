import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { ajouterCartes } from './cartes'
import { cartesCollees, corriger, sujets } from './corriger'
import { lisible, jour } from './dates'
import { db, lire, type Langue, type Texte } from './db'
import { consigne, consigneTexte } from './espagnol'

/** La correction d'un texte : en cours, reçue, ou à faire soi-même. */
export function Corrige({ id }: { id: string }) {
  const d = useLiveQuery(async () => ({ t: await db.textes.get(id), cle: await lire('cleCorrection', '') }), [id])
  if (!d?.t) return null
  const { t, cle } = d, s = sujets(t)
  if (!s) return null
  if (t.correction) {
    const { phrases, bilan, cartes } = t.correction, fautes = phrases.filter((p) => p.erreurs.length).length
    return <div className="corrige">
      <h2>{fautes ? 'Ta correction' : 'Aucune erreur trouvée'}</h2>
      {phrases.map((p, i) => <div className="corrige-phrase" key={i}>
        {phrases.length > 1 && <small>{s.demandes[i]}</small>}
        {p.erreurs.length > 0 && <p lang="es" className="doux">{t.phrases[i]}</p>}
        <p lang="es" className="bonne">{p.corrigee}</p>
        {p.erreurs.length ? <ul>{p.erreurs.map((e, k) => <li key={k}>{e}</li>)}</ul> : <small>Juste</small>}
      </div>)}
      {bilan && <p><strong>À retenir.</strong> {bilan}</p>}
      <p className="doux">{cartes ? `${cartes} ${cartes > 1 ? 'cartes ajoutées' : 'carte ajoutée'} à ton paquet d'espagnol. ` : ''}Correction faite par une IA : elle peut se tromper. Un doute ? Vérifie avant de retenir.</p>
    </div>
  }
  if (cle && t.attend && !t.souci) return <p role="status">Correction en cours… Tu peux quitter : elle t'attendra dans Espagnol, « Mes textes ».</p>
  return <>
    {cle ? <><p role="status">{t.souci ?? 'Ce texte n’a pas été corrigé dans l’app.'}</p><button className="principal" onClick={() => corriger(t.id)}>{t.souci ? 'Réessayer' : 'Corriger'}</button></>
      : <p>Pour une correction automatique, <a href="#/reglages/correction">active-la dans Réglages</a> : c'est gratuit, et à faire une seule fois.</p>}
    <details className="plus"><summary>Corriger avec Claude à la place</summary>
      <Copier texte={s.demandes.length > 1 ? consigne(s.lecon, t.phrases) : consigneTexte(s.lecon, s.demandes[0], t.phrases[0])} />
      <Coller langue="es" />
    </details>
  </>
}

/** Tous les textes écrits, du plus récent au plus ancien. */
export function MesTextes() {
  const l = useLiveQuery(() => db.textes.toArray())
  const [ouvert, setOuvert] = useState('')
  if (!l?.length) return null
  const nom = (t: Texte) => sujets(t)?.lecon.titre ?? 'Texte'
  return <section><details className="plus"><summary><h2>Mes textes</h2></summary>
    {[...l].sort((a, b) => b.ts - a.ts).map((t) => <div className="texte-ligne" key={t.id}>
      <button className="lien" aria-expanded={ouvert === t.id} onClick={() => setOuvert(ouvert === t.id ? '' : t.id)}>{nom(t)}</button>
      <small>{lisible(jour(new Date(t.ts)))}, {t.correction ? 'corrigé' : 'à corriger'}</small>
      {ouvert === t.id && <div>{!t.correction && t.phrases.map((p, i) => <p lang="es" key={i}>{p}</p>)}<Corrige id={t.id} /></div>}
    </div>)}
  </details></section>
}

/** Coller des cartes venues d'ailleurs, par exemple la réponse de Claude. */
export function Coller({ langue }: { langue: Langue }) {
  const [t, setT] = useState('')
  const [message, setMessage] = useState('')
  const n = cartesCollees(t).length
  return <div style={{ marginTop: 14 }}>
    <label>Coller des cartes<textarea rows={4} value={t} placeholder="Colle ici la réponse entière de Claude" onChange={(e) => { setT(e.target.value); setMessage('') }} /></label>
    <button disabled={!n} onClick={async () => { const r = await ajouterCartes(langue, cartesCollees(t)); setT(''); setMessage(`${r.ajoutees} ${r.ajoutees > 1 ? 'cartes ajoutées' : 'carte ajoutée'}${r.doublons ? `, ${r.doublons} déjà là` : ''}.`) }}>{n ? `Ajouter ${n} ${n > 1 ? 'cartes' : 'carte'}` : 'Ajouter'}</button>{' '}
    <span role="status">{message || (t.trim() && !n ? 'Aucune carte trouvée dans ce texte.' : '')}</span>
  </div>
}

function Copier({ texte }: { texte: string }) {
  const [etat, setEtat] = useState('')
  const zone = useRef<HTMLTextAreaElement>(null)
  return (
    <>
      <button style={{ width: '100%' }} onClick={async () => {
        try { await navigator.clipboard.writeText(texte); setEtat('Copié. Colle-le dans Claude.') } catch {
          // Hors HTTPS, le presse-papiers moderne est bloqué.
          zone.current!.select()
          setEtat(document.execCommand('copy') ? 'Copié. Colle-le dans Claude.' : 'Copie bloquée : sélectionne le texte ci-dessous.')
        }
      }}>Copier mon texte pour Claude</button>
      <p role="status" className="doux" style={{ marginTop: 8 }}>{etat}</p>
      <details><summary>Voir le texte copié</summary><textarea ref={zone} readOnly value={texte} rows={12} /></details>
    </>
  )
}
