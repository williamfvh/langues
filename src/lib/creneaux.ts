import { ajouter, versDate } from './dates'
import type { Langue, Seance } from './db'
import { estSeance } from './conseil'

/** jours : 0 = lundi … 6 = dimanche. heure : HH:MM. */
export interface Creneau { jours: number[]; heure: string }
export type Creneaux = Record<Langue, Creneau>
export const SANS_CRENEAU: Creneaux = { en: { jours: [], heure: '18:00' }, es: { jours: [], heure: '18:00' } }
export const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
export const DUREE: Record<Langue, number> = { en: 30, es: 20 }
const LANGUES: Langue[] = ['en', 'es']

const numero = (j: string) => (versDate(j).getDay() + 6) % 7
const faite = (seances: Seance[], langue: Langue, j: string) => seances.some((s) => s.langue === langue && s.jour === j && estSeance(s))

export function creneauxValides(x: unknown): x is Creneaux {
  return !!x && LANGUES.every((l) => {
    const c = (x as Creneaux)[l]
    return !!c && Array.isArray(c.jours) && c.jours.every((n) => Number.isInteger(n) && n >= 0 && n <= 6) && typeof c.heure === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(c.heure)
  })
}

/** Prochaine séance prévue, aujourd'hui compris tant qu'elle n'est pas faite. */
export function prochain(c: Creneaux, seances: Seance[], j: string): { langue: Langue; jour: string; heure: string } | null {
  for (let n = 0; n <= 7; n++) {
    const d = ajouter(j, n)
    const l = LANGUES.filter((x) => c[x].jours.includes(numero(d)) && !(n === 0 && faite(seances, x, d))).sort((a, b) => c[a].heure.localeCompare(c[b].heure))[0]
    if (l) return { langue: l, jour: d, heure: c[l].heure }
  }
  return null
}

/** Séance prévue ces 6 derniers jours et jamais faite depuis. « depuis » : jour où les horaires ont été choisis. */
export function aRattraper(c: Creneaux, seances: Seance[], j: string, depuis: string): Langue | null {
  if (!depuis) return null
  const manquees = LANGUES.flatMap((l) => {
    for (let n = 1; n <= 6; n++) {
      const d = ajouter(j, -n)
      if (d < depuis) break
      if (c[l].jours.includes(numero(d))) return seances.some((s) => s.langue === l && s.jour >= d && estSeance(s)) ? [] : [{ l, d }]
    }
    return []
  })
  return manquees.sort((a, b) => a.d.localeCompare(b.d))[0]?.l ?? null
}

/** Rendez-vous hebdomadaires pour le calendrier du téléphone, avec une alerte à l'heure dite. */
export function calendrier(c: Creneaux, j: string): string {
  const compact = (d: string) => d.replaceAll('-', '')
  const code = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Langues//FR', 'CALSCALE:GREGORIAN']
  for (const x of LANGUES) {
    const { jours, heure } = c[x]
    if (!jours.length) continue
    let d = j
    while (!jours.includes(numero(d))) d = ajouter(d, 1)
    // Heures locales sans fuseau : 18:00 reste 18:00 après le changement d'heure.
    l.push('BEGIN:VEVENT', `UID:langues-${x}@local`, `DTSTAMP:${compact(j)}T000000Z`, `DTSTART:${compact(d)}T${heure.replace(':', '')}00`, `DURATION:PT${DUREE[x]}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${[...jours].sort().map((n) => code[n]).join(',')}`, `SUMMARY:Séance ${x === 'en' ? "d'anglais" : "d'espagnol"}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Ouvre Langues', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT')
  }
  return [...l, 'END:VCALENDAR', ''].join('\r\n')
}
