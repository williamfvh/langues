import { useLiveQuery } from 'dexie-react-hooks'
import { alerte, bilanSemaine, BUT_ANGLAIS_MIN, BUT_ESPAGNOL, conseiller, semaineDuPlan } from '../lib/conseil'
import { ecart, lisible, lundi } from '../lib/dates'
import { db, lire } from '../lib/db'
import { prochaine } from '../lib/espagnol'
import { aVoir } from '../lib/fsrs'
import { Barre, Entete, useDateToefl, useJour } from '../lib/ui'

export default function Aujourdhui() {
  const j = useJour()
  const toefl = useDateToefl()
  const seances = useLiveQuery(() => db.seances.toArray())
  const testCetteSemaine = useLiveQuery(async () => (await db.tests.toArray()).some((t) => lundi(t.jour) === lundi(j)), [j], false)
  const dues = useLiveQuery(async () => {
    const [c, r] = await Promise.all([db.cartes.toArray(), db.revisions.toArray()])
    return { en: aVoir(c, r, 'en').length, es: aVoir(c, r, 'es').length }
  }, [j])
  const acquises = useLiveQuery(() => lire<string[]>('leconsAcquises', []), [], [] as string[])
  const suivante = prochaine(acquises)
  if (!seances || !dues) return null

  const c = conseiller({ jour: j, seances, dues, lecon: suivante ? `${suivante.titre}. 8 phrases à trous, 5 phrases à écrire.` : 'Programme terminé : choisis une leçon à refaire.', testCetteSemaine })
  const a = alerte(seances, j)
  const en = bilanSemaine(seances, 'en', j)
  const es = bilanSemaine(seances, 'es', j)
  const reste = ecart(j, toefl)
  const p = semaineDuPlan(j)
  return (
    <>
      <Entete titre="Aujourd'hui" droite={<a href="#/reglages">Réglages</a>} />
      <p className="doux">{lisible(j)}</p>
      {a && <div className="alerte" role="status"><p><strong>{a.texte}</strong> 20 minutes maintenant suffisent pour repartir.</p></div>}
      <div className="bloc">
        <h2 style={{ fontSize: '1.3rem' }}>{c.titre}</h2>
        <p>{c.detail}</p>
        {c.lien && <a className="bouton principal" href={c.lien}>Commencer</a>}
      </div>
      <section>
        <h2>Cette semaine</h2>
        <div className="nb">Anglais : {en.minutes} min sur {BUT_ANGLAIS_MIN} <span className="doux">({en.nombre} {en.nombre > 1 ? 'séances' : 'séance'})</span></div>
        <Barre valeur={en.minutes / BUT_ANGLAIS_MIN} />
        <div className="nb">Espagnol : {es.nombre} {es.nombre > 1 ? 'séances' : 'séance'} sur {BUT_ESPAGNOL}</div>
        <Barre valeur={es.nombre / BUT_ESPAGNOL} />
      </section>
      <section>
        <h2>TOEFL ITP</h2>
        {reste > 0 ? <p><span className="grand">{reste}</span> {reste > 1 ? 'jours restants' : 'jour restant'}</p>
          : <p>{reste === 0 ? "C'est aujourd'hui." : "La date du test est passée. Mets-la à jour si besoin."}</p>}
        {p && <p className="doux">Semaine {p.numero} sur 16. {p.section} : {p.theme}</p>}
        <label>Date du test
          <input type="date" value={toefl} onChange={(e) => e.target.value && db.reglages.put({ cle: 'dateToefl', valeur: e.target.value })} />
        </label>
      </section>
    </>
  )
}
