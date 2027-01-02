import { Postale, useEtapes } from '../lib/affiche'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { afficher, ajouterCartes, echapper, langueDuFichier, lireTxt, nettoyer } from '../lib/cartes'
import { db, NOM, type Carte, type EtatFsrs, type Langue, type Revision } from '../lib/db'
import { cartesDiagnostic, lireFaits, pretes } from '../lib/enonces'
import { apercu, aVoir, delai, enregistrerRevision } from '../lib/fsrs'
import { Etude, Suite } from '../lib/exo'
import { CARTES_PAR_SERIE } from '../lib/journee'
import { useSuivi } from '../lib/journal'
import { mettreAJour, remplacer, resteReserve } from '../lib/renouveler'
import { ecart, jour } from '../lib/dates'
import { Entete } from '../lib/ui'
import { Coller } from '../lib/correction'
import { dire } from '../lib/voix'

const LANGUES: Langue[] = ['en', 'es']

export function Cartes() {
  const cartes = useLiveQuery(() => db.cartes.toArray())
  const revisions = useLiveQuery(() => db.revisions.toArray())
  const [langue, setLangue] = useState<Langue>('en')
  const [message, setMessage] = useState('')
  const reserve = useLiveQuery(async () => ({ en: await resteReserve('en'), es: await resteReserve('es') }))
  const faits = useLiveQuery(lireFaits)
  const fichiers = useRef<HTMLInputElement>(null)
  if (!cartes || !revisions || !faits) return null

  async function importer(liste: { nom: string; texte: string }[]) {
    const bilan: string[] = []
    for (const f of liste) {
      const l = langueDuFichier(f.nom) ?? langue
      const { cartes: lues, ignorees } = lireTxt(f.texte)
      if (!lues.length) { bilan.push(`${f.nom} : aucune carte trouvée.`); continue }
      const r = await ajouterCartes(l, lues)
      bilan.push(`${NOM[l]} : ${r.ajoutees} ajoutées${r.doublons ? `, ${r.doublons} déjà présentes` : ''}${ignorees ? `, ${ignorees} lignes incomplètes ignorées` : ''}.`)
    }
    await mettreAJour()
    setMessage(bilan.join(' '))
  }
  async function ajouterDiagnostic() {
    const n = (await ajouterCartes('en', cartesDiagnostic('en'))).ajoutees + (await ajouterCartes('es', cartesDiagnostic('es'))).ajoutees
    setMessage(n ? `${n} ${n > 1 ? 'cartes ajoutées' : 'carte ajoutée'}.` : 'Ces cartes sont déjà là.')
  }
  return (
    <>
      <Entete titre="Cartes" />
      {LANGUES.map((l) => {
        const n = aVoir(pretes(cartes, faits), revisions, l).length
        const total = pretes(cartes, faits).filter((c) => c.langue === l).length, attente = cartes.filter((c) => c.langue === l).length - total
        return (
          <div className="bloc paquet" key={l} data-langue={l}>
            <h2>{NOM[l]}</h2>
            <p className="nb">{total ? <><span className="grand">{n}</span> à voir sur {total}</> : 'Paquet vide'}</p>
            {attente > 0 && <p className="doux nb">{attente} {attente > 1 ? 'cartes de grammaire attendent leur leçon' : 'carte de grammaire attend sa leçon'}</p>}
            {reserve && <p className="doux nb">{reserve[l] ? `${reserve[l]} nouveaux mots en réserve` : 'Réserve épuisée : tes erreurs continuent de créer des cartes'}</p>}
            {total > 0 && (n ? <a className="bouton principal" href={`#/cartes/revision/${l}`}>Réviser</a> : <p className="doux">Rien à revoir aujourd'hui.</p>)}
          </div>
        )
      })}
      <p className="doux" style={{ marginTop: 18 }}>Les paquets se remplissent seuls : quelques mots par jour, tes erreurs, et les mots de tes séances. Si tu en rates beaucoup, le rythme ralentit. Un mot nouveau que tu connais déjà ? Choisis « Facile » : un autre le remplace aussitôt.</p>
      <details className="plus"><summary><h2>Gérer mes cartes</h2></summary>
      <section>
        <h2>Importer</h2>
        <div className="rangee">
          <button onClick={() => ajouterDiagnostic()}>Mes 39 cartes du diagnostic</button>
          <button onClick={() => fichiers.current!.click()}>Un fichier .txt</button>
        </div>
        <input ref={fichiers} type="file" accept=".txt,text/plain" multiple hidden onChange={async (e) => {
          const l = await Promise.all([...e.target.files!].map(async (f) => ({ nom: f.name, texte: await f.text() })))
          e.target.value = ''
          await importer(l)
        }} />
        <p role="status" style={{ marginTop: 10 }}>{message}</p>
      </section>
      <Ajout langue={langue} setLangue={setLangue} />
      <Liste cartes={cartes.filter((c) => c.langue === langue)} langue={langue} />
      </details>
    </>
  )
}

function Ajout({ langue, setLangue }: { langue: Langue; setLangue: (l: Langue) => void }) {
  const vide = { recto: '', verso: '', note: '' }
  const [c, setC] = useState(vide)
  const [message, setMessage] = useState('')
  const html = (t: string) => echapper(t.trim()).replace(/\n/g, '<br>')
  return (
    <section>
      <h2>Ajouter une carte</h2>
      <div className="onglets">{LANGUES.map((l) => <button key={l} aria-pressed={langue === l} onClick={() => setLangue(l)}>{NOM[l]}</button>)}</div>
      <form onSubmit={async (e) => {
        e.preventDefault()
        const r = await ajouterCartes(langue, [{ recto: html(c.recto), verso: html(c.verso), note: html(c.note) }])
        if (r.ajoutees) { setC(vide); setMessage('Carte ajoutée.') } else setMessage('Une carte avec ce recto existe déjà.')
      }}>
        <label>Recto<textarea required value={c.recto} onChange={(e) => setC({ ...c, recto: e.target.value })} /></label>
        <label>Verso<input required value={c.verso} onChange={(e) => setC({ ...c, verso: e.target.value })} /></label>
        <label>Explication (facultatif)<input value={c.note} onChange={(e) => setC({ ...c, note: e.target.value })} /></label>
        <button disabled={!c.recto.trim() || !c.verso.trim()}>Ajouter</button> <span role="status">{message}</span>
      </form>
      <Coller langue={langue} />
    </section>
  )
}

function Liste({ cartes, langue }: { cartes: Carte[]; langue: Langue }) {
  if (!cartes.length) return null
  return (
    <section><details>
      <summary>Voir les {cartes.length} cartes : {NOM[langue].toLowerCase()}</summary>
      {cartes.map((c) => (
        <div className="ligne" key={c.id}>
          <div><div dangerouslySetInnerHTML={afficher(c.recto)} /><div className="doux" dangerouslySetInnerHTML={afficher(c.verso)} /></div>
          <button className="lien" onClick={() => confirm('Supprimer cette carte et sa progression ?') && db.cartes.delete(c.id)}>Supprimer</button>
        </div>
      ))}
    </details></section>
  )
}

const NOTES = [[1, 'À revoir'], [2, 'Difficile'], [3, 'Bien'], [4, 'Facile']] as const

export function RevisionCartes({ langue }: { langue: Langue }) {
  const [carte, setCarte] = useState<Carte | null | undefined>(undefined)
  const [passe, setPasse] = useState('')
  const [suites, setSuites] = useState<Record<number, EtatFsrs>>({})
  const [visible, setVisible] = useState(false)
  const [bilan, setBilan] = useState({ faites: 0, reste: 0 })
  const [pause, setPause] = useState(false)
  const occupe = useRef(false)
  const suivre = useSuivi(langue, 'cartes')

  async function suivante(faites: number, derniere?: string) {
    const revisions = await db.revisions.toArray()
    const file = aVoir(pretes(await db.cartes.toArray(), await lireFaits()), revisions, langue)
    // Évite de remontrer tout de suite la même carte s'il en reste d'autres.
    const c = file.find((x) => x.id !== derniere) ?? file[0] ?? null
    if (c) { setSuites(await apercu(c.fsrs)); setPasse(histoire(c, revisions)) }
    setVisible(false); setCarte(c); setBilan({ faites, reste: file.length })
  }
  useEffect(() => { suivante(0) }, [langue])

  async function repondre(note: number) {
    if (occupe.current || !carte) return
    occupe.current = true
    try {
      await enregistrerRevision(carte, note)
      if (!carte.fsrs.reps && note === 4) await remplacer(langue, jour())
      const faites = bilan.faites + 1
      await suivre(`${faites} ${faites > 1 ? 'révisions' : 'révision'} de cartes`)
      if (faites % CARTES_PAR_SERIE === 0) { setPause(true); scrollTo(0, 0) }
      await suivante(faites, carte.id)
    } finally { occupe.current = false }
  }
  const ici = useEtapes()
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!carte || pause) return
      if (!visible && (e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); setVisible(true) }
      if (visible && ['1', '2', '3', '4'].includes(e.key)) repondre(Number(e.key))
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  if (carte === undefined) return null
  if (carte === null || pause) return (
    <>
      <Postale langue={langue} n={ici?.[langue] ?? 0} titre={carte ? 'Bonne série' : bilan.faites ? 'Paquet à jour' : 'Rien à revoir'}>
        <p>{bilan.faites ? `${bilan.faites} ${bilan.faites > 1 ? 'cartes revues' : 'carte revue'}.` : 'Reviens demain.'} {carte ? `${bilan.reste} attendent encore, sans urgence.` : ''}</p>
      </Postale>
      <div className="apres"><Suite />{carte && <button className="discret" onClick={() => setPause(false)}>Encore {Math.min(CARTES_PAR_SERIE, bilan.reste)} cartes</button>}</div>
    </>
  )
  const t = Date.now(), dansSerie = bilan.faites % CARTES_PAR_SERIE, phrase = phraseAudio(carte)
  return (
    <Etude titre={NOM[langue]} valeur={dansSerie / Math.min(CARTES_PAR_SERIE, dansSerie + bilan.reste)} quitter="#/">
      <div className="exo">
        <p className="aide">{passe}</p>
        <div key={`${carte.id}${bilan.faites}`} className={`fiche${visible ? ' ouverte' : ''}`} lang={langue} onClick={() => setVisible(true)}>
          <div className="recto" dangerouslySetInnerHTML={afficher(carte.recto)} />
          {visible && <div className="verso"><div className="reponse" dangerouslySetInnerHTML={afficher(carte.verso)} />{carte.note && <p className="doux" dangerouslySetInnerHTML={afficher(carte.note)} />}
            {phrase && <button className="lien" onClick={(e) => { e.stopPropagation(); dire([{ texte: phrase }], langue, 0.9) }}>Écouter la phrase</button>}</div>}
        </div>
        <div className="pied"><div>{visible
          ? <><p className="petit centre">Tu l'avais ?</p><div className="notes">{NOTES.map(([n, nom]) => <button key={n} data-note={n} onClick={() => repondre(n)}>{nom}<small>{suites[n] && delai(suites[n].dueAt - t)}</small></button>)}</div></>
          : <button className="principal" onClick={() => setVisible(true)}>Voir la réponse</button>}</div></div>
      </div>
    </Etude>
  )
}

/** Pourquoi cette carte est là : nouvelle, ou revue à cause de ta dernière réponse. */
function histoire(c: Carte, revisions: Revision[]): string {
  const r = revisions.filter((x) => x.carteId === c.id).sort((a, b) => b.ts - a.ts)[0]
  if (!c.fsrs.reps || !r) return 'Nouvelle carte'
  const n = ecart(r.jour, jour()), quand = n <= 0 ? "aujourd'hui" : n === 1 ? 'hier' : `il y a ${n} jours`
  return `Vue ${quand}, notée « ${NOTES.find(([x]) => x === r.note)?.[1] ?? 'Bien'} »`
}

/** Phrase complète à lire à voix haute, quand le recto contient un trou. */
function phraseAudio(c: Carte): string | null {
  const texte = (h: string) => { const d = document.createElement('div'); d.innerHTML = nettoyer(h); return (d.querySelector('i') ?? d).textContent ?? '' }
  const r = texte(c.recto)
  return r.split('___').length === 2 && c.verso.length < 60 ? r.replace('___', texte(c.verso)).replace(/\([^)]*\)/g, '') : null
}
