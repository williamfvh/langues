import { useLiveQuery } from 'dexie-react-hooks'
import { alerte, bilanSemaine, BUT_ANGLAIS_MIN, BUT_ESPAGNOL, conseiller, semaineDuPlan } from '../lib/conseil'
import { prochain, SANS_CRENEAU } from '../lib/creneaux'
import { ajouter, ecart, lisible, lundi } from '../lib/dates'
import { db, lire, NOM } from '../lib/db'
import { minutesBloc, NOM_BLOC, NOM_ES, prochainBloc, prochaineEs, SEANCES_EN } from '../lib/parcours'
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
  const suivante = prochaineEs(acquises)
  const blocs = useLiveQuery(() => lire<string[]>('blocsAnglais', []), [], [] as string[])
  const bloc = prochainBloc(blocs)
  const creneaux = useLiveQuery(() => lire('creneaux', SANS_CRENEAU))
  if (!seances || !dues || !creneaux) return null
  const rdv = prochain(creneaux, seances, j)

  const c = conseiller({ jour: j, seances, dues, lecon: suivante ? `${suivante.lecon.titre}. ${NOM_ES[suivante.type]}.` : 'Programme terminé : choisis une leçon à refaire.',
    anglais: bloc && `Séance ${SEANCES_EN.indexOf(bloc.seance) + 1} sur ${SEANCES_EN.length}. ${bloc.seance.titre}. Prochain bloc : ${NOM_BLOC[bloc.seance.blocs[bloc.index].type].toLowerCase()}, ${minutesBloc(bloc.seance.blocs[bloc.index])} min.`,
    testCetteSemaine, prevu: rdv?.jour === j ? rdv.langue : null })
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
      <p style={{ marginTop: 14 }}>{rdv
        ? <>Prochaine séance prévue : <strong>{NOM[rdv.langue].toLowerCase()}, {rdv.jour === j ? "aujourd'hui" : rdv.jour === ajouter(j, 1) ? 'demain' : lisible(rdv.jour)} à {rdv.heure.replace(':', ' h ')}</strong>. <a href="#/reglages">Changer</a></>
        : <a href="#/reglages">Choisis tes jours et tes heures de séance</a>}</p>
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
        {p?.section === 'Mesure' && <p className="doux">Cette semaine : {p.theme}</p>}
        <label>Date du test
          <input type="date" value={toefl} onChange={(e) => e.target.value && db.reglages.put({ cle: 'dateToefl', valeur: e.target.value })} />
        </label>
      </section>
    </>
  )
}
