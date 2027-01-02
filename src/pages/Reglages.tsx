import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { jour, lisible } from '../lib/dates'
import { calendrier, JOURS, SANS_CRENEAU, type Creneau } from '../lib/creneaux'
import { db, ecrire, lire, NOM, type Langue } from '../lib/db'
import { exporter, restaurer, verifier, type Sauvegarde } from '../lib/sauvegarde'
import { RDV_TEST } from '../lib/journee'
import { abonner, etatAppareil, moments, recoder, type Abonnement } from '../lib/rappels'
import { corrigerTout, essayerCle } from '../lib/corriger'
import { Entete, useDateToefl } from '../lib/ui'

export default function Reglages() {
  const theme = useLiveQuery(() => lire('theme', 'clair'), [], 'clair')
  const fichier = useRef<HTMLInputElement>(null)
  const [avant, setAvant] = useState<Sauvegarde | null>(null)
  const [attente, setAttente] = useState<Sauvegarde | null>(null)
  const [message, setMessage] = useState('')

  const sons = useLiveQuery(() => lire('sons', true), [], true), toefl = useDateToefl()
  const rdvTest = useLiveQuery(() => lire('rdvTest', RDV_TEST), [], RDV_TEST)
  const creneaux = useLiveQuery(() => lire('creneaux', SANS_CRENEAU), [], SANS_CRENEAU)
  const changer = async (l: Langue, c: Partial<Creneau>) => { await ecrire('creneaux', { ...creneaux, [l]: { ...creneaux[l], ...c } }); if (c.jours) await ecrire('creneauxDepuis', jour()) }

  function telecharger(contenu: string, type: string, nom: string) {
    const url = URL.createObjectURL(new Blob([contenu], { type }))
    const a = document.createElement('a')
    a.href = url
    a.download = nom
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  async function sauver() {
    telecharger(JSON.stringify(await exporter(), null, 1), 'application/json', `langues-${jour()}.json`)
    await ecrire('derniereSauvegarde', Date.now())
    setMessage('Sauvegarde téléchargée.')
  }
  async function choisir(f?: File) {
    if (!f) return
    try { setAttente(verifier(await f.text())); setMessage('') } catch (e) { setAttente(null); setMessage((e as Error).message) }
    fichier.current!.value = ''
  }
  return (
    <>
      <Entete titre="Réglages" droite={<a href="#/">Retour</a>} />
      <h2>Mes séances</h2>
      <p className="doux">Choisis un moment que tu tiens déjà, par exemple juste après un repas. Conseil : une ou deux fois l'anglais, trois fois l'espagnol.</p>
      {(['en', 'es'] as Langue[]).map((l) => (
        <div key={l} style={{ marginBottom: 16 }}>
          <strong>{NOM[l]}</strong>
          <div className="jours">{JOURS.map((n, i) => {
            const pris = creneaux[l].jours.includes(i)
            return <button key={n} aria-pressed={pris} onClick={() => changer(l, { jours: pris ? creneaux[l].jours.filter((x) => x !== i) : [...creneaux[l].jours, i].sort() })}>{n}</button>
          })}</div>
          <label>Heure<input type="time" value={creneaux[l].heure} onChange={(e) => e.target.value && changer(l, { heure: e.target.value })} /></label>
        </div>
      ))}
      <strong>Contrôle de la semaine</strong>
      <div className="jours">{JOURS.map((n, i) => <button key={n} aria-pressed={rdvTest.jour === i} onClick={() => ecrire('rdvTest', { ...rdvTest, jour: i })}>{n}</button>)}</div>
      <label>Heure<input type="time" value={rdvTest.heure} onChange={(e) => e.target.value && ecrire('rdvTest', { ...rdvTest, heure: e.target.value })} /></label>
      <Rappels moments={moments(creneaux, rdvTest)} pret={creneaux.en.jours.length > 0 || creneaux.es.jours.length > 0} />
      {(creneaux.en.jours.length > 0 || creneaux.es.jours.length > 0) && <details className="plus"><summary><h2>Rappels par le calendrier</h2></summary>
        <button style={{ width: '100%' }} onClick={() => telecharger(calendrier(creneaux, jour()), 'text/calendar', 'seances-langues.ics')}>Mettre les rappels dans mon calendrier</button>
        <p className="doux" style={{ marginTop: 8 }}>Ouvre le fichier téléchargé avec ton calendrier : c'est lui qui te préviendra, même si l'app est fermée. Si tu changes d'heure ici, supprime les anciens rappels avant d'ajouter les nouveaux.</p>
      </details>}
      <Correcteur />
      <section>
      <h2>Apparence et sons</h2>
      <div className="onglets">
        {['clair', 'sombre'].map((t) => <button key={t} aria-pressed={theme === t} onClick={() => ecrire('theme', t)}>{t === 'clair' ? 'Clair' : 'Sombre'}</button>)}
      </div>
      <label className="interrupteur"><span>Sons et vibrations</span><input type="checkbox" role="switch" checked={sons} onChange={(e) => { ecrire('sons', e.target.checked) }} /></label>
      <label>Date du TOEFL<input type="date" value={toefl} onChange={(e) => e.target.value && ecrire('dateToefl', e.target.value)} /></label>
      </section>
      <section>
        <h2>Sauvegarde</h2>
        <p className="doux">Tes données sont seulement sur cet appareil. Exporte-les de temps en temps, et avant de changer de téléphone.</p>
        <div className="rangee">
          <button onClick={sauver}>Exporter</button>
          <button onClick={() => fichier.current!.click()}>Importer</button>
        </div>
        <input ref={fichier} type="file" accept=".json,application/json" hidden onChange={(e) => choisir(e.target.files?.[0])} />
        {attente && (
          <div className="alerte" style={{ marginTop: 14 }}>
            <p>Sauvegarde du {lisible(jour(new Date(attente.date)))} : {attente.donnees.cartes.length} cartes, {attente.donnees.seances.length} entrées de journal. Elle remplacera toutes les données de cet appareil.</p>
            <div className="rangee" style={{ marginTop: 12 }}>
              <button onClick={() => setAttente(null)}>Annuler</button>
              <button onClick={async () => { const a = await exporter(); await restaurer(attente); setAvant(a); setAttente(null); setMessage('Données restaurées.') }}>Remplacer</button>
            </div>
          </div>
        )}
        <p role="status" style={{ marginTop: 14 }}>{message}</p>
        {avant && <button onClick={async () => { await restaurer(avant); setAvant(null); setMessage('Tes données d’avant sont revenues.') }}>Annuler la restauration</button>}
      </section>
    </>
  )
}

/** La clé reste sur l'appareil : ni dans le site, ni dans les sauvegardes. */
function Correcteur() {
  const cle = useLiveQuery(() => lire('cleCorrection', ''))
  const [saisie, setSaisie] = useState('')
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const bloc = useRef<HTMLDivElement>(null)
  useEffect(() => { if (cle !== undefined && location.hash.endsWith('/correction')) bloc.current?.scrollIntoView() }, [cle === undefined])
  if (cle === undefined) return null
  return (
    <div className="bloc" ref={bloc} style={{ margin: '18px 0' }}>
      <h2>Correction automatique</h2>
      {cle ? <>
        <p>Activée. À la fin d'une séance, tes phrases sont corrigées et tes erreurs deviennent des cartes.</p>
        <button onClick={async () => { await db.reglages.delete('cleCorrection'); setMessage('Désactivée. La clé est effacée de cet appareil.') }}>Désactiver</button>
      </> : <>
        <p>Tes phrases d'espagnol sont corrigées par Groq, une IA gratuite. À faire une seule fois :</p>
        <ol className="pas">
          <li><a className="bouton" href="https://console.groq.com/keys" target="_blank" rel="noreferrer">Ouvrir Groq</a><small>Crée un compte, puis « Create API Key », et copie la clé. Si une carte bancaire est demandée, arrête-toi là.</small></li>
          <li><form onSubmit={async (e) => {
            e.preventDefault(); setOccupe(true); setMessage('')
            const c = saisie.trim(), souci = await essayerCle(c)
            if (souci) setMessage(souci); else { await ecrire('cleCorrection', c); setSaisie(''); setMessage(''); corrigerTout() }
            setOccupe(false)
          }}><label>Ta clé Groq<input type="password" autoComplete="off" value={saisie} onChange={(e) => setSaisie(e.target.value)} /></label>
            <button className="principal" disabled={occupe || !saisie.trim()}>{occupe ? 'Un instant…' : 'Activer'}</button></form></li>
        </ol>
        <p className="doux">Seuls tes textes d'espagnol et leurs consignes partent chez Groq, aux États-Unis. N'y écris rien de privé. La clé reste sur ce téléphone.</p>
      </>}
      <p role="status" className="doux" style={{ margin: '10px 0 0' }}>{message}</p>
    </div>
  )
}

const SECRET = 'RAPPELS'
/** Page des secrets du dépôt qui sert ce site. Rien sur un PC en local. */
const depot = location.hostname.endsWith('.github.io') ? `https://github.com/${location.hostname.split('.')[0]}/${location.pathname.split('/')[1]}` : null

function Rappels({ moments: m, pret }: { moments: string[]; pret: boolean }) {
  const a = useLiveQuery(async () => ({ abo: await lire<Abonnement | null>('rappels', null), recu: await lire('dernierRappel', 0) }))
  const [message, setMessage] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [voir, setVoir] = useState(false)
  const etat = etatAppareil()
  if (!a) return null
  const { abo, recu } = a, change = !!abo && abo.moments.join() !== m.join()
  const muet = !!abo && Date.now() - Math.max(recu, abo.depuis) > 4 * 86_400_000
  async function copier(t: string) {
    try { await navigator.clipboard.writeText(t); setMessage('Code copié. Il est personnel : colle-le seulement dans GitHub.') } catch { setMessage('La copie automatique est bloquée. Appuie dans la case du code : il se sélectionne, puis choisis « Copier ».') }
  }
  return (
    <div className="bloc" style={{ margin: '18px 0' }}>
      <h2>Notifications</h2>
      {etat === 'installer' ? <p>Sur iPhone, ajoute d'abord l'app à l'écran d'accueil : Partager, puis « Sur l'écran d'accueil ». Ouvre-la de là, et reviens ici.</p>
        : etat === 'impossible' ? <p>Ce navigateur ne gère pas les notifications. Utilise les rappels par le calendrier, plus bas.</p>
        : etat === 'refuse' ? <p>Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du téléphone ou du navigateur, puis reviens ici.</p>
        : !depot ? <p>Active-les depuis le site en ligne, sur ton téléphone : c'est là que tu les recevras.</p>
        : !abo ? <>
          <p>L'app te prévient à l'heure de ta séance, te relance 2 h après si elle n'est pas faite, et te rappelle tes cartes les autres jours.</p>
          {!pret && <p>Choisis d'abord au moins un jour ci-dessus.</p>}
          <button className="principal" disabled={!pret || occupe} onClick={async () => { setOccupe(true); setMessage(''); try { await ecrire('rappels', await abonner(m)) } catch (e) { setMessage((e as Error).message) } setOccupe(false) }}>{occupe ? 'Un instant…' : 'Activer'}</button>
        </> : <>
          {change ? <p><strong>Tes horaires ont changé.</strong> Copie le nouveau code et remplace le secret {SECRET}.</p>
            : recu > abo.depuis ? <p>{muet ? <strong>Aucun rappel reçu depuis plus de 4 jours. Vérifie le secret, ou réactive.</strong> : 'Les rappels fonctionnent.'} Dernier reçu : {lisible(jour(new Date(recu)))}.</p>
            : <p>Dernière étape, une seule fois : donner le code à GitHub, qui enverra les rappels gratuitement.</p>}
          <ol className="pas"><li><button onClick={async () => { const n = change ? recoder(abo, m) : abo; setVoir(true); await copier(n.code); await ecrire('rappels', n) }}>Copier le code</button>
            {voir && !change && <textarea readOnly rows={4} aria-label="Code des rappels" value={abo.code} style={{ marginTop: 10, fontSize: 13, wordBreak: 'break-all' }} onFocus={(e) => e.target.select()} onClick={(e) => { e.currentTarget.focus(); e.currentTarget.setSelectionRange(0, abo.code.length) }} />}</li>
            <li><a className="bouton" href={`${depot}/settings/secrets/actions/new`} target="_blank" rel="noreferrer">Ouvrir GitHub</a><small>Nom : {SECRET}. Colle le code dans « Secret », puis « Add secret ».</small><small>Page 404 ? Tu n'es pas connecté : <a href={`https://github.com/login?return_to=${encodeURIComponent(`${new URL(depot).pathname}/settings/secrets/actions/new`)}`} target="_blank" rel="noreferrer">connecte-toi à GitHub</a> avec le compte du site.</small></li></ol>
          <div className="rangee"><button onClick={async () => { (await navigator.serviceWorker.ready).active?.postMessage('essai-rappel') }}>Voir un exemple</button><button onClick={async () => { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe(); await db.reglages.bulkDelete(['rappels', 'dernierRappel']); setMessage('Notifications arrêtées sur cet appareil.') }}>Désactiver</button></div>
        </>}
      <p role="status" className="doux" style={{ margin: '10px 0 0' }}>{message}</p>
    </div>
  )
}
