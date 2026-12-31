import DOMPurify from 'dompurify'
import { db, nouvelId, type Carte, type Langue } from './db'
import { etatNeuf } from './fsrs'

/** Seules les balises de mise en forme passent ; aucun attribut, donc ni script, ni lien, ni image. */
export const nettoyer = (html: string) =>
  DOMPurify.sanitize(html, { ALLOWED_TAGS: ['b', 'i', 'u', 'em', 'strong', 'br', 'sub', 'sup', 'p', 'div', 'span', 'ul', 'ol', 'li'], ALLOWED_ATTR: [] })

export const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Les rares formules \( … \) deviennent du texte : 25 × 60 / 40. */
export function formules(t: string): string {
  return t.replace(/\\\((.*?)\\\)/g, (_, f: string) => f
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_m, a: string, b: string) => {
      const entoure = (x: string) => (/[+-]/.test(x.replace(/\([^()]*\)/g, '')) ? `(${x})` : x)
      return `${entoure(a)} / ${entoure(b)}`
    })
    .replace(/\s*\\times\s*/g, ' × ').replace(/\{,\}/g, ',').replace(/\\Rightarrow/g, '⇒'))
}
export const afficher = (html: string) => ({ __html: nettoyer(formules(html)) })

export interface Lue { recto: string; verso: string; note: string; apres?: string }

/** Lit un export texte d'Anki : en-têtes « # », séparateur, champs éventuellement entre guillemets. */
export function lireTxt(brut: string): { cartes: Lue[]; ignorees: number } {
  let t = brut.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  let sep = '\t', html = true
  while (t.startsWith('#')) {
    const fin = t.indexOf('\n')
    const [cle, val = ''] = (fin < 0 ? t : t.slice(0, fin)).slice(1).split(/:(.*)/s)
    if (cle === 'separator') sep = ({ tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ', colon: ':' } as Record<string, string>)[val.trim().toLowerCase()] ?? (val.trim() || '\t')
    if (cle === 'html') html = val.trim() !== 'false'
    t = fin < 0 ? '' : t.slice(fin + 1)
  }
  const cartes: Lue[] = []
  let ignorees = 0, i = 0
  while (i < t.length) {
    const champs: string[] = []
    for (;;) {
      let v: string | null = null
      if (t[i] === '"') {
        // Un guillemet n'ouvre un champ que s'il est bien refermé avant un séparateur.
        let k = i + 1
        for (; k < t.length; k++) if (t[k] === '"') { if (t[k + 1] === '"') k++; else break }
        if (k < t.length && (k + 1 >= t.length || t[k + 1] === sep || t[k + 1] === '\n')) { v = t.slice(i + 1, k).replace(/""/g, '"'); i = k + 1 }
      }
      if (v === null) { let k = i; while (k < t.length && t[k] !== sep && t[k] !== '\n') k++; v = t.slice(i, k); i = k }
      champs.push(v.trim())
      if (i < t.length && t[i] === sep) { i++; continue }
      i++
      break
    }
    const [recto = '', verso = '', note = ''] = champs.map((c) => (html ? c.replace(/\n/g, '<br>') : echapper(c).replace(/\n/g, '<br>')))
    if (!recto && !verso) continue
    if (!recto || !verso) { ignorees++; continue }
    cartes.push({ recto, verso, note })
  }
  return { cartes, ignorees }
}

/** Le soulignement ne compte pas : une carte resoulignée reste la même carte. */
export const cle = (recto: string) => recto.replace(/<\/?u>/g, '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()

/** Ajoute les cartes absentes du paquet. Une carte déjà présente garde son contenu et sa progression. */
export async function ajouterCartes(langue: Langue, lues: Lue[]): Promise<{ ajoutees: number; doublons: number }> {
  return db.transaction('rw', db.cartes, async () => {
    const connues = new Set((await db.cartes.where('langue').equals(langue).toArray()).map((c) => cle(c.recto)))
    const ts = Date.now()
    const neuves: Carte[] = []
    for (const l of lues) {
      const k = cle(l.recto)
      if (connues.has(k)) continue
      connues.add(k)
      const id = nouvelId()
      neuves.push({ id, langue, recto: nettoyer(l.recto), verso: nettoyer(l.verso), note: nettoyer(l.note), cree: ts + neuves.length, fsrs: etatNeuf(id, ts), ...(l.apres && { apres: l.apres }) })
    }
    await db.cartes.bulkAdd(neuves)
    return { ajoutees: neuves.length, doublons: lues.length - neuves.length }
  })
}
export function langueDuFichier(nom: string): Langue | null {
  if (/espagnol|spanish/i.test(nom)) return 'es'
  return /toefl|anglais|english/i.test(nom) ? 'en' : null
}
