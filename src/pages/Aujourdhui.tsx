import { useLiveQuery } from 'dexie-react-hooks'
import { Heros, etape } from '../lib/affiche'
import { alerte, bilanSemaine, BUT_ANGLAIS_MIN, BUT_ESPAGNOL, conseiller, estSeance, semaineDuPlan } from '../lib/conseil'
import { JOURS, prochain, SANS_CRENEAU, type Creneaux } from '../lib/creneaux'
import { ajouter, ecart, lisible, lundi } from '../lib/dates'
import { db, lire, NOM, type Langue, type Seance } from '../lib/db'
import { LECONS } from '../lib/espagnol'
import { minutesBloc, NOM_BLOC, NOM_ES, prochainBloc, prochaineEs, SEANCES_EN } from '../lib/parcours'
import { aVoir } from '../lib/fsrs'
import { Barre, useDateToefl, useJour } from '../lib/ui'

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
  const l: Langue = c.lien?.startsWith('#/espagnol') || c.lien === '#/cartes/revision/es' ? 'es' : 'en'
  const ou = l === 'es' ? etape('es', suivante ? LECONS.indexOf(suivante.lecon) : LECONS.length) : etape('en', bloc ? SEANCES_EN.indexOf(bloc.seance) : SEANCES_EN.length)
  return (
    <div data-langue={l}>
      <Heros grand langue={l} n={ou} titre={c.titre} sur={lisible(j)} droite={<a href="#/reglages">Réglages</a>} />
      <div className="feuille">
        <p className="chapeau">{c.detail}</p>
        {c.lien && <a className="bouton principal" href={c.lien}>Commencer</a>}
        {a && <div className="alerte" role="status"><p><strong>{a.texte}</strong> 20 minutes maintenant suffisent pour repartir.</p></div>}
        <section>
          <h2>Cette semaine</h2>
          <Semaine j={j} seances={seances} creneaux={creneaux} />
          <div className="deux nb">
            <div data-langue="en"><b>{en.minutes}</b> min d'anglais<small>sur {BUT_ANGLAIS_MIN}</small><Barre valeur={en.minutes / BUT_ANGLAIS_MIN} /></div>
            <div data-langue="es"><b>{es.nombre}</b> {es.nombre > 1 ? 'séances' : 'séance'} d'espagnol<small>sur {BUT_ESPAGNOL}</small><Barre valeur={es.nombre / BUT_ESPAGNOL} /></div>
          </div>
          <p>{rdv
            ? <>Prochain rendez-vous : <strong>{NOM[rdv.langue].toLowerCase()}, {rdv.jour === j ? "aujourd'hui" : rdv.jour === ajouter(j, 1) ? 'demain' : lisible(rdv.jour)} à {rdv.heure.replace(':', ' h ')}</strong>. <a href="#/reglages">Changer</a></>
            : <a href="#/reglages">Choisis tes jours et tes heures de séance</a>}</p>
        </section>
        <section className="compte">
          {reste > 0 ? <p><span className="grand">{reste}</span> {reste > 1 ? 'jours' : 'jour'} avant le TOEFL ITP</p>
            : <p>{reste === 0 ? "Le TOEFL ITP, c'est aujourd'hui." : 'La date du test est passée. Mets-la à jour si besoin.'}</p>}
          {p?.section === 'Mesure' && <p>Cette semaine : {p.theme}</p>}
          <details><summary>Changer la date</summary>
            <label>Date du test
              <input type="date" value={toefl} onChange={(e) => e.target.value && db.reglages.put({ cle: 'dateToefl', valeur: e.target.value })} />
            </label>
          </details>
        </section>
      </div>
    </div>
  )
}

/** Les 7 jours : plein = séance faite, cercle = séance prévue. */
function Semaine({ j, seances, creneaux }: { j: string; seances: Seance[]; creneaux: Creneaux }) {
  return (
    <ul className="semaine">{JOURS.map((nom, i) => {
      const d = ajouter(lundi(j), i)
      const etats = (['en', 'es'] as Langue[]).map((l) => ({ l, fait: seances.some((s) => s.langue === l && s.jour === d && estSeance(s)), prevu: d >= j && creneaux[l].jours.includes(i) })).filter((x) => x.fait || x.prevu)
      return <li key={nom} className={d === j ? 'auj' : ''} aria-label={`${lisible(d)} : ${etats.map((x) => `${NOM[x.l].toLowerCase()} ${x.fait ? 'fait' : 'prévu'}`).join(', ') || 'rien'}`}>
        <span>{nom}</span><div>{etats.map((x) => <i key={x.l} data-langue={x.l} className={x.fait ? 'fait' : ''} />)}</div></li>
    })}</ul>
  )
}
