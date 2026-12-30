import donnees from '../data/espagnol.json'

export interface Trou { phrase: string; reponses: string[]; explication: string }
export interface Lecon { id: string; point: number; titre: string; explication: string[]; trous: Trou[]; ecrire: string[] }
export const LECONS = donnees.lecons as Lecon[]
export const SEUIL = 0.7

const lisse = (t: string) => t.normalize('NFC').toLowerCase().replace(/\s*\/\s*/g, ' / ').replace(/[.,;:!?¡¿]/g, '').replace(/\s+/g, ' ').trim()
/** Retire les accents, mais garde ñ : ano et año sont deux mots. */
const sansAccent = (t: string) => t.normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC')

export function comparer(saisie: string, reponses: string[]): 'juste' | 'accent' | 'faux' {
  const s = lisse(saisie)
  if (reponses.some((r) => lisse(r) === s)) return 'juste'
  return reponses.some((r) => sansAccent(lisse(r)) === sansAccent(s)) ? 'accent' : 'faux'
}

const demande = `Corrige ainsi, en français :
1. Pour chaque phrase : la version corrigée, puis chaque erreur expliquée en une ligne simple. Si la phrase est juste, dis-le sans rien inventer.
2. Signale à part les erreurs sur le point travaillé, les mots français hispanisés et les faux amis.
3. Propose une version plus naturelle quand c'est utile, sans dépasser le niveau B1.
4. Termine par mes 2 erreurs les plus importantes, puis 3 cartes Anki au plus dans un bloc de code. Une carte par ligne, trois colonnes séparées par une tabulation : recto, verso, explication. Le recto est une phrase à trou avec ___, la traduction en français d'abord.`
const intro = (l: Lecon) => `Tu es mon professeur d'espagnol. Je suis francophone, niveau A2, objectif B1. Je travaille ce point : « ${l.titre} ».`

export const consigne = (l: Lecon, phrases: string[]) => `${intro(l)}

Voici mes 5 phrases, avec la consigne de chacune :
${phrases.map((p, i) => `${i + 1}. (${l.ecrire[i]}) ${p.trim()}`).join('\n')}

${demande}`

export const consigneTexte = (l: Lecon, sujet: string, texte: string) => `${intro(l)}

Sujet : ${sujet}
Voici mon texte :
${texte.trim()}

${demande}`
