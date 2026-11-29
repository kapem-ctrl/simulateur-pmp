/** Jour local au format AAAA-MM-JJ (les jours d'étude suivent le fuseau du PC, pas UTC). */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return localDay(new Date(y, m - 1, d - 1))
}

/**
 * Série de jours d'étude consécutifs se terminant aujourd'hui, ou hier si rien n'a encore été fait aujourd'hui
 * (la série n'est pas perdue avant la fin de la journée).
 */
export function studyStreak(days: string[], today: Date): number {
  const set = new Set(days)
  let cursor = localDay(today)
  if (!set.has(cursor)) cursor = previousDay(cursor)
  let n = 0
  while (set.has(cursor)) {
    n++
    cursor = previousDay(cursor)
  }
  return n
}
