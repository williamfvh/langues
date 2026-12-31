import { useLiveQuery } from 'dexie-react-hooks'
import { etape, Heros, useEtapes } from '../lib/affiche'
import { alerte, bilanSemaine, BUT_ANGLAIS_MIN, BUT_ESPAGNOL, estSeance } from '../lib/conseil'
import { JOURS, prochain, SANS_CRENEAU, type Creneaux } from '../lib/creneaux'
import { ajouter, ecart, jour, lisible, lundi } from '../lib/dates'
import { db, lire, NOM, type Langue, type Seance } from '../lib/db'
import { Coche } from '../lib/exo'
import { useJournee } from '../lib/journee'
import { Barre, useDateToefl, useJour } from '../lib/ui'

const EN_MOT = ['', 'Une étape', 'Deux étapes', 'Trois étapes', 'Quatre étapes', 'Cinq étapes', 'Six étapes', 'Sept étapes']

export default function Aujourdhui() {
  const j = useJour()
  const toefl = useDateToefl()
  const seances = useLiveQuery(() => db.seances.toArray())
  const creneaux = useLiveQuery(() => lire('creneaux', SANS_CRENEAU))
  const sauvegarde = useLiveQuery(async () => ({ le: await lire('derniereSauvegarde', 0), n: await db.reponses.count() }))
  const p = useJournee(), ici = useEtapes()
  if (!seances || !creneaux || !p || !ici) return null
  const { etapes, suivante, libre } = p
  const rdv = prochain(creneaux, seances, j), a = alerte(seances, j)
  const en = bilanSemaine(seances, 'en', j), es = bilanSemaine(seances, 'es', j), reste = ecart(j, toefl)
  const l: Langue = suivante?.langue ?? etapes.at(-1)?.langue ?? 'es'
  const afaire = etapes.filter((e) => !e.fait), minutes = afaire.reduce((t, e) => t + e.minutes, 0)
  return (
    <div data-langue={l}>
      <Heros langue={l} n={ici[l] ?? etape(l, 0)} titre={suivante ? suivante.titre : "C'est fait pour aujourd'hui"} sur={lisible(j)} droite={<a href="#/reglages">Réglages</a>} />
      <div className="feuille">
        {suivante ? <>
          <p className="chapeau">{suivante.detail}</p>
          <a className="bouton principal" href={suivante.lien}>{etapes.some((e) => e.fait) ? 'Continuer' : 'Commencer'}, {suivante.minutes} min</a>
        </> : <>
          <p className="chapeau">{etapes.length ? `Tout est coché. ${rdv ? `Prochaine séance : ${rdv.jour === ajouter(j, 1) ? 'demain' : lisible(rdv.jour)}.` : 'À demain.'}` : 'Rien à revoir. Tu peux souffler, ou prendre un peu d’avance.'}</p>
          <a className="bouton" style={{ width: '100%' }} href={l === 'es' ? '#/espagnol' : '#/anglais'}>Prendre un peu d'avance</a>
        </>}
        {a && suivante && <div className="alerte" role="status"><p><strong>{a.texte}</strong> 20 minutes maintenant suffisent pour repartir.</p></div>}
        {etapes.length > 0 && <section>
          <h2>Ta journée<small>{afaire.length ? `${EN_MOT[afaire.length]}, ${minutes} min` : 'Finie'}</small></h2>
          <ol className="etapes">{etapes.map((e) => (
            <li key={e.id} data-langue={e.id === 'controle' ? undefined : e.langue} className={e.fait ? 'fait' : e === suivante ? 'suite' : ''}><a href={e.lien}>
              <span className="pastille">{e.fait && <Coche />}</span><span className="quoi"><b>{e.titre}{e.fait && <span className="cache"> : fait</span>}</b><small>{e.detail}</small></span>{!e.fait && <small className="nb">{e.minutes} min</small>}</a></li>
          ))}</ol>
          {libre && suivante && rdv && <p className="doux" style={{ marginTop: 14 }}>Pas de séance prévue aujourd'hui. Si tu veux : <a href={rdv.langue === 'es' ? '#/espagnol/seance' : '#/anglais/seance'}>prendre de l'avance {rdv.langue === 'es' ? 'en espagnol' : 'en anglais'}</a></p>}
        </section>}
        <section>
          <h2>Cette semaine</h2>
          <Semaine j={j} seances={seances} creneaux={creneaux} />
          <div className="deux nb">
            <div data-langue="en"><b>{en.minutes}</b><small> sur {BUT_ANGLAIS_MIN} min d'anglais</small><Barre valeur={en.minutes / BUT_ANGLAIS_MIN} /></div>
            <div data-langue="es"><b>{es.nombre}</b><small> sur {BUT_ESPAGNOL} séances d'espagnol</small><Barre valeur={es.nombre / BUT_ESPAGNOL} /></div>
          </div>
          {!rdv && <a className="invite" href="#/reglages">Choisis tes horaires, l'app te relancera à l'heure dite</a>}
        </section>
        <a className="compte" href="#/progres">{reste > 0 ? <><span className="grand nb">{reste}</span><span>{reste > 1 ? 'jours' : 'jour'} avant le TOEFL ITP</span></> : <span>{reste === 0 ? "Le TOEFL ITP, c'est aujourd'hui." : 'La date du test est passée : change-la dans Réglages.'}</span>}</a>
        {sauvegarde && sauvegarde.n > 60 && ecart(jour(new Date(sauvegarde.le)), j) > 30 && <p className="doux" style={{ marginTop: 20 }}>{sauvegarde.le ? 'Ta dernière sauvegarde a plus d’un mois.' : 'Ta progression n’a jamais été sauvegardée.'} <a href="#/reglages">Sauvegarder</a></p>}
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
        <span>{nom[0]}</span><div>{etats.map((x) => <i key={x.l} data-langue={x.l} className={x.fait ? 'fait' : ''} />)}</div></li>
    })}</ul>
  )
}
