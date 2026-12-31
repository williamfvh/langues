import espagnolTxt from '../data/espagnol-diagnostic.txt?raw'
import toeflTxt from '../data/toefl-itp-diagnostic.txt?raw'
import { ajouterCartes, echapper, lireTxt } from './cartes'
import { RESERVE } from './controle'
import { db, ecrire, lire, type Langue, type Revision } from './db'
import { aVoir } from './fsrs'
import type { TrouSuivi } from './parcours'
import { decouper, fautif, type Question } from './written'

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
  for (const l of ['en', 'es'] as Langue[]) {
    if (await lire(`renouvele-${l}`, '') === j) continue
    await ecrire(`renouvele-${l}`, j)
    const cartes = await db.cartes.toArray(), revisions = await db.revisions.where('carteId').above('').toArray()
    if (!cartes.some((c) => c.langue === l) && !(await lire(`amorce-${l}`, false))) await ajouterCartes(l, lireTxt(l === 'en' ? toeflTxt : espagnolTxt).cartes)
    await ecrire(`amorce-${l}`, true)
    const paquet = (await db.cartes.toArray()).filter((c) => c.langue === l)
    const n = combien({ neuves: paquet.filter((c) => !c.fsrs.reps).length, aVoir: aVoir(paquet, revisions, l).length, revisions: revisions.filter((r) => r.langue === l) })
    if (!n) continue
    // Un mot déjà appris dans une leçon n'est pas redonné. « donnes » garde la trace des cartes supprimées.
    const donnes = await lire<string[]>(`donnes-${l}`, [])
    const connus = new Set(paquet.map((c) => c.verso.toLowerCase()))
    const choisis = RESERVE[l].filter((m) => !donnes.includes(m.phrase) && !connus.has(m.mot.toLowerCase())).slice(0, n)
    await ajouterCartes(l, choisis.map((m) => ({ recto: `${echapper(m.fr)}<br><i>${echapper(m.phrase)}</i>`, verso: echapper(m.mot), note: m.autres.length ? `Aussi : ${echapper(m.autres.join(', '))}` : '' })))
    await ecrire(`donnes-${l}`, [...donnes, ...choisis.map((m) => m.phrase)])
  }
}
export const resteReserve = async (l: Langue) => { const d = await lire<string[]>(`donnes-${l}`, []); return RESERVE[l].filter((m) => !d.includes(m.phrase)).length }

/* Une erreur devient une carte, sans rien demander. */
export const carteEcrit = (q: Question) => ajouterCartes('en', [{
  recto: `Trouve l'erreur :<br><i>${decouper(q.phrase).map((m) => (m.lettre === q.erreur ? `<u>${echapper(m.texte)}</u>` : echapper(m.texte))).join('')}</i>`,
  verso: `${echapper(fautif(q))} → <b>${echapper(q.correction)}</b>`, note: echapper(q.explication) }])
export const carteChoix = (q: { phrase: string; choix: string[]; explication: string }) => ajouterCartes('en', [{ recto: `Complète :<br><i>${echapper(q.phrase)}</i>`, verso: echapper(q.choix[0]), note: echapper(q.explication) }])
export const carteTrou = (t: TrouSuivi) => ajouterCartes('es', [{ recto: `<i>${echapper(t.trou.phrase)}</i>`, verso: echapper(t.trou.reponses[0]), note: echapper(t.trou.explication) }])
