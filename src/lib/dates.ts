/** Dates locales au format AAAA-MM-JJ : jamais d'UTC, pour ne pas décaler d'un jour le soir. */
export function jour(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function versDate(j: string): Date {
  const [a, m, d] = j.split('-').map(Number)
  return new Date(a, m - 1, d)
}
export function ajouter(j: string, n: number): string {
  const d = versDate(j)
  d.setDate(d.getDate() + n)
  return jour(d)
}
/** Nombre de jours de a à b. L'arrondi absorbe les changements d'heure. */
export function ecart(a: string, b: string): number {
  return Math.round((versDate(b).getTime() - versDate(a).getTime()) / 86_400_000)
}
export function lundi(j: string): string {
  return ajouter(j, -((versDate(j).getDay() + 6) % 7))
}
export function lisible(j: string, court = false): string {
  return versDate(j).toLocaleDateString('fr-FR', court ? { day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' })
}
