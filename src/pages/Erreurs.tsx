import { useEffect, useState } from 'react'
import { Postale, useEtapes } from '../lib/affiche'
import { jour } from '../lib/dates'
import { db, ecrire, lire, type Langue } from '../lib/db'
import { LECONS } from '../lib/espagnol'
import { leconDe, lireFaits } from '../lib/enonces'
import { Etude, Pied, Suite } from '../lib/exo'
import { ratees, trouDe, type MiniTest } from '../lib/journee'
import { useSuivi } from '../lib/journal'
import { melanger, STRUCTURE, type TrouSuivi } from '../lib/parcours'
import { Qcm } from '../lib/qcm'
import { Serie, type Resultat } from '../lib/serie'
import { Trous, type Reponse1 } from '../lib/trous'
import { choisir, decouper, fautif, QUESTIONS, SECONDES, type Question } from '../lib/written'

/** Les questions ratées les jours d'avant, jusqu'à ce qu'elles passent. */
export function Erreurs({ langue }: { langue: Langue }) {
  const [x, setX] = useState<{ trous: TrouSuivi[]; ecrit: Question[]; choix: typeof STRUCTURE }>()
  const [etape, setEtape] = useState(0)
  const [bilan, setBilan] = useState({ ok: 0, sur: 0 })
  const suivre = useSuivi(langue, 'cartes'), ici = useEtapes()
  useEffect(() => {
    Promise.all([db.reponses.toArray(), lireFaits()]).then(([r, faits]) => {
      const cles = ratees(r, jour(), faits)[langue].slice(0, 8)
      setX({ trous: cles.map(trouDe).filter((t) => t !== null), ecrit: QUESTIONS.filter((q) => cles.includes(q.id)), choix: STRUCTURE.filter((q) => cles.includes(q.id)) })
    })
  }, [])
  if (!x) return null
  const total = x.trous.length + x.ecrit.length + x.choix.length
  const suite = async (ok: number, sur: number, dernier: boolean) => {
    const b = { ok: bilan.ok + ok, sur: bilan.sur + sur }
    setBilan(b); suivre(`Erreurs reprises : ${b.ok}/${b.sur}`)
    if (dernier) await ecrire(`erreurs-${langue}`, jour())
    setEtape(etape + 1); scrollTo(0, 0)
  }
  if (langue === 'es' && x.trous.length && !etape) return <Trous titre="Une phrase que tu avais ratée" liste={x.trous} quitter="#/" fini={(n) => suite(n, x.trous.length, true)} />
  if (langue === 'en' && x.ecrit.length && !etape) return <Serie liste={x.ecrit} quitter="#/" fini={(r) => suite(r.filter((y) => y.juste).length, r.length, !x.choix.length)} />
  if (langue === 'en' && x.choix.length && etape === (x.ecrit.length ? 1 : 0)) return <Qcm titre="Une phrase que tu avais ratée" quitter="#/" langue="en" secondes={SECONDES} items={x.choix.map((q) => ({ id: q.id, regle: q.regle, question: q.phrase, choix: q.choix, explication: q.explication }))} fini={(n, sur) => suite(n, sur, true)} />
  return <><Postale langue={langue} n={ici?.[langue] ?? 0} titre={total ? 'Erreurs reprises' : 'Aucune erreur à reprendre'}>
    {bilan.sur > 0 && <p><span className="grand">{bilan.ok}</span> sur {bilan.sur}. {bilan.ok < bilan.sur ? 'Les autres reviendront un autre jour.' : 'Elles sont toutes passées.'}</p>}</Postale><div className="apres"><Suite /></div></>
}

/** Contrôle de la semaine : 8 phrases d'espagnol, 8 d'anglais, sur ce qui a été vu. Aucune correction avant la fin. */
export function ControleSemaine() {
  const [x, setX] = useState<{ es: TrouSuivi[]; en: Question[] }>()
  const [etape, setEtape] = useState<'debut' | 'es' | 'en' | 'fin'>('debut')
  const [rEs, setREs] = useState<Reponse1[]>([])
  const [rEn, setREn] = useState<Resultat[]>([])
  const [avant, setAvant] = useState<MiniTest | null>(null)
  const suivre = useSuivi('en', 'cartes'), ici = useEtapes()
  useEffect(() => {
    (async () => {
      const r = await db.reponses.toArray(), faits = await lireFaits()
      const vue = Math.max(0, ...LECONS.map((l, i) => (faits.has(l.id) ? i : 0))), vues = QUESTIONS.filter((q) => faits.has(leconDe(q.id)!))
      setX({ es: melanger(LECONS[vue], r, 8), en: choisir(vues.length ? vues : QUESTIONS.filter((q) => q.regle === 'accord'), r, 8) })
      setAvant((await lire<MiniTest[]>('controles', [])).at(-1) ?? null)
    })()
  }, [])
  if (!x) return null
  async function finir(en: Resultat[]) {
    setREn(en)
    const t: MiniTest = { jour: jour(), en: [en.filter((y) => y.juste).length, en.length], es: [rEs.filter((y) => y.juste).length, rEs.length] }
    const l = await lire<MiniTest[]>('controles', [])
    await ecrire('controles', [...l.filter((y) => y.jour !== t.jour), t])
    await suivre(`Contrôle : anglais ${t.en.join('/')}, espagnol ${t.es.join('/')}`)
    setEtape('fin'); scrollTo(0, 0)
  }
  if (etape === 'debut') return (
    <Etude titre="Contrôle de la semaine" valeur={0} quitter="#/"><div className="exo"><div className="exo-corps lecon"><ul>
      <li>8 phrases d'espagnol à compléter, puis 8 phrases d'anglais où trouver l'erreur.</li><li>Rien n'est corrigé avant la fin : on mesure ce que tu sais sans aide.</li><li>Ce que tu rates revient dans tes erreurs et dans tes cartes.</li></ul>
    </div><Pied action="Commencer" suite={() => setEtape('es')} /></div></Etude>
  )
  if (etape === 'es') return <Trous muet titre="Complète la phrase" liste={x.es} quitter="#/" surReponse={(r) => setREs((l) => [...l, r])} fini={() => { setEtape('en'); scrollTo(0, 0) }} />
  if (etape === 'en') return <Serie muet liste={x.en} quitter="#/" fini={finir} />
  const n = rEs.filter((y) => y.juste).length + rEn.filter((y) => y.juste).length, sur = rEs.length + rEn.length
  const precedent = avant && avant.en[1] + avant.es[1] === sur ? avant.en[0] + avant.es[0] : null
  return (
    <>
      <Postale langue="es" n={ici?.es ?? 0} titre="Contrôle terminé">
        <p><span className="grand">{n}</span> sur {sur}{precedent !== null && `, contre ${precedent} la dernière fois`}</p>
        <p>Espagnol {rEs.filter((y) => y.juste).length} sur {rEs.length}, anglais {rEn.filter((y) => y.juste).length} sur {rEn.length}.</p>
      </Postale>
      <div className="apres"><Suite /></div>
      {n < sur && <section><h2>À revoir</h2>
        {rEs.filter((y) => !y.juste).map((y) => <div className="reprise" key={y.titre}><p lang="es">{y.titre.replace('___', '…')}</p><p><s>{y.saisie}</s> <strong lang="es">{y.bonne}</strong></p><p className="doux">{y.explication}</p></div>)}
        {rEn.filter((y) => !y.juste).map(({ q }) => <div className="reprise" key={q.id}><p lang="en">{decouper(q.phrase).map((m) => m.texte).join('')}</p><p lang="en"><s>{fautif(q)}</s> <strong>{q.correction}</strong></p><p className="doux">{q.explication}</p></div>)}
      </section>}
    </>
  )
}
