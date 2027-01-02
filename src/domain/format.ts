import type { SetValues } from './nextSet'

const DAY_MS = 24 * 60 * 60 * 1000

const dateFormatter = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const weightFormatter = new Intl.NumberFormat('de-DE', {
  maximumFractionDigits: 3,
})

/** Formats a YYYY-MM-DD key as a German calendar date (24.10.2026). */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  if (year === undefined || month === undefined || day === undefined) return dateKey

  const date = new Date(year, month - 1, day)
  if (Number.isNaN(date.getTime())) return dateKey
  // Years 0–99 would otherwise be mapped to 1900–1999.
  date.setFullYear(year)

  return dateFormatter.format(date)
}

/** Formats a weight with a decimal comma, matching how weights are typed. */
export function formatWeight(weight: number): string {
  return weightFormatter.format(weight)
}

/** Formats a weight for an input field: decimal comma, no thousands separator. */
export function formatWeightInput(weight: number): string {
  return String(weight).replace('.', ',')
}

/** One set: "72,5 kg × 8", or "8 Wdh." for a bodyweight set. */
export function formatSet({ weight, reps }: SetValues): string {
  return weight === 0 ? `${reps} Wdh.` : `${formatWeight(weight)} kg × ${reps}`
}

/** Several sets in workout order, naming a repeated weight once: "60 kg × 8; 62,5 kg × 7, 6". */
export function formatSets(sets: SetValues[]): string {
  const groups: { weight: number; reps: number[] }[] = []
  for (const { weight, reps } of sets) {
    const group = groups.at(-1)
    if (group?.weight === weight) group.reps.push(reps)
    else groups.push({ weight, reps: [reps] })
  }
  return groups
    .map(({ weight, reps }) =>
      weight === 0 ? `${reps.join(', ')} Wdh.` : `${formatWeight(weight)} kg × ${reps.join(', ')}`,
    )
    .join('; ')
}

/** Days since 1970 for a YYYY-MM-DD key, independent of time zones and clock changes. */
export function dayNumber(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number)
  return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) / DAY_MS
}

/** "heute", "gestern", "vor 4 Tagen", "vor 3 Wochen", and the date when it is long ago. */
export function formatRelativeDay(dateKey: string, todayKey: string): string {
  const days = dayNumber(todayKey) - dayNumber(dateKey)
  if (days === 0) return 'heute'
  if (days === 1) return 'gestern'
  if (days > 1 && days < 14) return `vor ${days} Tagen`
  if (days >= 14 && days < 60) return `vor ${Math.floor(days / 7)} Wochen`
  return `am ${formatDateKey(dateKey)}`
}

/** A duration as minutes and seconds: "1:30". */
export function formatDuration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
