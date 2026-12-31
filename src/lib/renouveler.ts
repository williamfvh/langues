import { ajouterCartes, cle, echapper, nettoyer } from './cartes'
import { RESERVE } from './controle'
import { db, ecrire, lire, type Carte, type Langue, type Revision } from './db'
import { blocDeRegle, cartesDiagnostic, fichier, lireFaits, pretes, rectoChoix, rectoEcrit, rectoTrou } from './enonces'
import { aVoir, CONNUS_PAR_JOUR } from './fsrs'
import type { TrouSuivi } from './parcours'
import { fautif, type Question } from './written'

/**
 * Combien de nouveaux mots aujourd'hui ? Le rythme suit la mémoire : on n'empile pas quand le paquet déborde,
 * et on ralentit quand plus d'une carte sur quatre est ratée.
 */
export function combien(e: { neuves: number; aVoir: number; revisions: Revision[] }): number {
  if (e.neuves >= 5 || e.aVoir > 30) return 0
  const r = [...e.revisions].filter((x) => !x.nouvelle).sort((a, b) => b.ts - a.ts).slice(0, 30)
  const ratees = r.filter((x) => x.note === 1).length
  return r.length >= 10 && ratees / r.length > 0.25 ? 2 : 5
}

/** Une fois par jour, à l'ouverture. Rend les cartes du diagnostic au premier passage. */
export async function renouveler(j: string) {
  await mettreAJour()
  const faits = await lireFaits()
  // Horaires choisis avant cette version : on ne réclame pas les séances d'avant.
  if (!(await lire('creneauxDepuis', ''))) await ecrire('creneauxDepuis', j)
  for (const l of ['en', 'es'] as Langue[]) {
    if (await lire(`renouvele-${l}`, '') === j) continue
    await ecrire(`renouvele-${l}`, j)
    const cartes = await db.cartes.toArray(), revisions = await db.revisions.where('carteId').above('').toArray()
    if (!cartes.some((c) => c.langue === l) && !(await lire(`amorce-${l}`, false))) await ajouterCartes(l, cartesDiagnostic(l))
    await ecrire(`amorce-${l}`, true)
    const paquet = (await db.cartes.toArray()).filter((c) => c.langue === l)
    const n = combien({ neuves: pretes(paquet, faits).filter((c) => !c.fsrs.reps).length, aVoir: aVoir(pretes(paquet, faits), revisions, l).length, revisions: revisions.filter((r) => r.langue === l) })
    if (!n) continue
    await donner(l, n, paquet)
  }
}

/** Tire n mots de la réserve. */
async function donner(l: Langue, n: number, paquet: Carte[]) {
  // Un mot déjà appris dans une leçon n'est pas redonné. « donnes » garde la trace des cartes supprimées.
  const donnes = await lire<string[]>(`donnes-${l}`, [])
  const connus = new Set(paquet.map((c) => c.verso.toLowerCase()))
  const choisis = RESERVE[l].filter((m) => !donnes.includes(m.phrase) && !connus.has(m.mot.toLowerCase())).slice(0, n)
  await ajouterCartes(l, choisis.map((m) => ({ recto: `${echapper(m.fr)}<br><i>${echapper(m.phrase)}</i>`, verso: echapper(m.mot), note: m.autres.length ? `Aussi : ${echapper(m.autres.join(', '))}` : '' })))
  await ecrire(`donnes-${l}`, [...donnes, ...choisis.map((m) => m.phrase)])
}

/** Mot déjà connu (« Facile » dès la première fois) : un autre le remplace tout de suite. */
export async function remplacer(l: Langue, j: string) {
  const connus = await db.revisions.where('jour').equals(j).filter((r) => r.langue === l && r.nouvelle && r.note === 4).count()
  const paquet = await db.cartes.where('langue').equals(l).toArray()
  if (connus <= CONNUS_PAR_JOUR && pretes(paquet, await lireFaits()).filter((c) => !c.fsrs.reps).length < 5) await donner(l, 1, paquet)
}
export const resteReserve = async (l: Langue) => { const d = await lire<string[]>(`donnes-${l}`, []); return RESERVE[l].filter((m) => !d.includes(m.phrase)).length }

/* Une erreur devient une carte, sans rien demander. */
export const carteEcrit = (q: Question) => ajouterCartes('en', [{ recto: rectoEcrit(q), verso: `${echapper(fautif(q))} → <b>${echapper(q.correction)}</b>`, note: echapper(q.explication), apres: blocDeRegle(q.regle) }])
export const carteChoix = (q: { regle: string; phrase: string; choix: string[]; explication: string }) => ajouterCartes('en', [{ recto: rectoChoix(q), verso: echapper(q.choix[0]), note: echapper(q.explication), apres: blocDeRegle(q.regle) }])
export const carteTrou = (t: TrouSuivi) => { const lecon = t.cle.split(':')[1]; return ajouterCartes('es', [{ recto: rectoTrou(lecon, t.trou.phrase), verso: echapper(t.trou.reponses[0]), note: echapper(t.trou.explication), apres: lecon }]) }

/** Remet au bon format les cartes créées par les anciennes versions. La progression ne change pas. */
export async function mettreAJour() {
  const connues = fichier()
  for (const c of await db.cartes.toArray()) {
    const f = connues.get(cle(c.recto))
    if (f) { const recto = nettoyer(f.recto); if (recto !== c.recto || f.apres !== c.apres) await db.cartes.update(c.id, { recto, apres: f.apres }) }
    // Carte importée où une seule partie est soulignée : le trait donnerait la réponse.
    else if (c.recto.startsWith("Trouve l'erreur") && c.recto.split('<u>').length === 2) await db.cartes.update(c.id, { recto: c.recto.replace(/<\/?u>/g, '') })
  }
}
