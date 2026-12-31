import { useRef, useState } from 'react'
import { db, nouvelId } from './db'
import { comparer } from './espagnol'
import { CONSIGNES } from './enonces'
import { Etude, Pied } from './exo'
import { trouDe } from './journee'
import type { TrouSuivi } from './parcours'
import { carteTrou } from './renouveler'
import { jouer } from './sons'
import { dire } from './voix'

export interface Reponse1 { titre: string; saisie: string; bonne: string; explication: string; juste: boolean }
type T = TrouSuivi & { aide?: string }

/** Phrases à trou. Une phrase ratée revient à la fin, et devient une carte. « muet » : pas de correction avant la fin. */
export function Trous({ titre, liste, quitter, muet, surReponse, fini }: { titre: string; liste: T[]; quitter: string; muet?: boolean; surReponse?: (r: Reponse1) => void; fini: (justes: number) => void }) {
  const [file, setFile] = useState(() => liste.map((t) => ({ t, bis: false })))
  const [i, setI] = useState(0)
  const [saisie, setSaisie] = useState('')
  const [verdict, setVerdict] = useState<ReturnType<typeof comparer> | null>(null)
  const justes = useRef(0)
  const champ = useRef<HTMLInputElement>(null)
  const { t: { trou: t, cle, regle, aide = CONSIGNES[regle.replace('es-', '')] }, bis } = file[i]
  const [avant, apres] = t.phrase.split('___')
  const complete = avant + (verdict === 'juste' ? saisie.trim() : t.reponses[0]) + apres

  function avancer() {
    if (i + 1 === file.length) return fini(justes.current)
    setI(i + 1); setSaisie(''); setVerdict(null); champ.current?.focus()
  }
  function valider() {
    if (verdict) return avancer()
    if (!saisie.trim()) return
    const v = comparer(saisie, t.reponses), juste = v === 'juste'
    if (!bis) {
      db.reponses.add({ id: nouvelId(), question: cle, regle, juste, ms: 0, ts: Date.now() })
      if (juste) justes.current++
      if (v === 'faux' && trouDe(cle)) carteTrou({ trou: t, cle, regle })
      surReponse?.({ titre: t.phrase, saisie, bonne: t.reponses[0], explication: t.explication, juste })
      if (!juste && !muet) setFile([...file, { t: file[i].t, bis: true }])
    }
    if (muet) return avancer()
    jouer(juste ? 'juste' : 'faux'); setVerdict(v)
  }
  return (
    <Etude titre={bis ? 'On la reprend' : titre} valeur={(i + (verdict ? 1 : 0)) / file.length} quitter={quitter}>
      <form className="exo" onSubmit={(e) => { e.preventDefault(); valider() }}>
        <div className="exo-corps" key={i}>
          {aide && <p className="aide">{aide}</p>}
          <p lang="es" className="enonce">{avant}<span className={`blanc${verdict ? (verdict === 'juste' ? ' bon' : ' mauvais') : ''}`}>{verdict ? (verdict === 'juste' ? saisie.trim() : t.reponses[0]) : saisie || '\u2003\u2003\u2003'}</span>{apres}</p>
        </div>
        {!verdict && <>
          <input ref={champ} aria-label="Ta réponse" placeholder="Écris le mot qui manque" lang="es" value={saisie} autoFocus enterKeyHint="done" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => setSaisie(e.target.value)} />
          <div className="accents">{[...'áéíóúñ'].map((c) => (
            <button type="button" key={c} aria-label={`Insérer ${c}`} onClick={() => {
              const el = champ.current!, d = el.selectionStart ?? saisie.length, f = el.selectionEnd ?? d
              setSaisie(saisie.slice(0, d) + c + saisie.slice(f))
              requestAnimationFrame(() => { el.focus(); el.setSelectionRange(d + 1, d + 1) })
            }}>{c}</button>
          ))}</div>
        </>}
        <Pied ton={verdict ? (verdict === 'juste' ? 'bon' : 'mauvais') : undefined} titre={verdict === 'juste' ? 'Juste' : verdict === 'accent' ? "Presque : c'est l'accent" : `La réponse : ${t.reponses[0]}`}
          action={verdict || muet ? 'Continuer' : 'Vérifier'} desactive={!saisie.trim()} suite={verdict ? avancer : undefined}>
          <p>{t.explication}</p>
          <button type="button" className="lien" onClick={() => dire([{ texte: complete }], 'es', 0.9)}>Écouter la phrase</button>
        </Pied>
      </form>
    </Etude>
  )
}
