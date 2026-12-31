import type { SetEntry, WorkoutSession } from './gymData'

/** Estimated one-repetition maximum (Epley). A single repetition is its own maximum. */
export function estimatedOneRepMax(weight: number, reps: number): number {
  return reps === 1 ? weight : weight * (1 + reps / 30)
}

// Epley estimates are floating-point; equal sets must compare as ties, not as tiny records.
const EPSILON = 1e-9

function isBetter(candidate: number, best: number) {
  return candidate > best + EPSILON
}

/** Rounds an estimated value for display; estimates never deserve more than 0,5 kg precision. */
export function roundEstimate(value: number): number {
  return Math.round(value * 2) / 2
}

export interface DatedSet extends SetEntry {
  date: string
}

export type RecordKind = 'weight' | 'estimate' | 'reps'

export interface ExerciseRecords {
  /** The earliest set that reached the heaviest weight. */
  heaviest: DatedSet | null
  /** The earliest set with the best estimated maximum. */
  bestEstimate: (DatedSet & { estimate: number }) | null
  /** The earliest bodyweight set with the most repetitions. */
  mostBodyweightReps: DatedSet | null
}

export interface RecordStats {
  records: ExerciseRecords
  /**
   * IDs of the sets that hold a record and beat an earlier set. The very first set of an exercise
   * (or its first bodyweight set) holds a record trivially, so it is not listed.
   */
  earnedIds: Set<string>
}

/**
 * The records of an exercise. This runs for every exercise at startup, so it walks the history
 * once and copies a set only when it takes a record.
 */
export function recordStats(history: WorkoutSession[]): RecordStats {
  const records: ExerciseRecords = { heaviest: null, bestEstimate: null, mostBodyweightReps: null }
  let firstWeighted: string | undefined
  let firstBodyweight: string | undefined

  // Sessions and their sets are stored newest first. Going backwards means oldest first, so with
  // strict comparisons ties keep the set that got there first.
  for (let sessionIndex = history.length - 1; sessionIndex >= 0; sessionIndex -= 1) {
    const session = history[sessionIndex]
    if (!session) continue
    const { date, sets } = session
    for (let setIndex = sets.length - 1; setIndex >= 0; setIndex -= 1) {
      const set = sets[setIndex]
      if (!set) continue
      const { id, weight, reps } = set
      if (weight === 0) {
        firstBodyweight ??= id
        if (!records.mostBodyweightReps || reps > records.mostBodyweightReps.reps) {
          records.mostBodyweightReps = { id, weight, reps, date }
        }
        continue
      }
      firstWeighted ??= id
      if (!records.heaviest || weight > records.heaviest.weight) {
        records.heaviest = { id, weight, reps, date }
      }
      const estimate = estimatedOneRepMax(weight, reps)
      if (!records.bestEstimate || isBetter(estimate, records.bestEstimate.estimate)) {
        records.bestEstimate = { id, weight, reps, date, estimate }
      }
    }
  }

  const earnedIds = new Set<string>()
  for (const set of [records.heaviest, records.bestEstimate, records.mostBodyweightReps]) {
    if (set && set.id !== firstWeighted && set.id !== firstBodyweight) earnedIds.add(set.id)
  }
  return { records, earnedIds }
}

/**
 * Which records a new set would set against every earlier set of the exercise. Records must be
 * strictly better, the very first set of an exercise is never a record, and bodyweight sets
 * (0 kg) compete on repetitions among themselves.
 */
export function recordsForNewSet(
  { heaviest, bestEstimate, mostBodyweightReps }: ExerciseRecords,
  candidate: { weight: number; reps: number },
): RecordKind[] {
  if (candidate.weight === 0) {
    return mostBodyweightReps && candidate.reps > mostBodyweightReps.reps ? ['reps'] : []
  }
  if (!heaviest || !bestEstimate) return []

  const kinds: RecordKind[] = []
  if (candidate.weight > heaviest.weight) kinds.push('weight')
  const estimate = estimatedOneRepMax(candidate.weight, candidate.reps)
  if (isBetter(estimate, bestEstimate.estimate)) kinds.push('estimate')
  return kinds
}

export interface ProgressPoint {
  date: string
  value: number
  weight: number
  reps: number
}

export interface ProgressSeries {
  metric: 'estimate' | 'reps'
  points: ProgressPoint[]
}

/**
 * The best set per training day, oldest first: the estimated maximum once there are two weighted
 * training days, otherwise bodyweight repetitions.
 */
export function progressSeries(history: WorkoutSession[]): ProgressSeries {
  const weighted = bestPerDay(history, 'estimate')
  // A bodyweight exercise with one weighted day still charts its repetitions.
  if (weighted.length >= 2) return { metric: 'estimate', points: weighted }
  const reps = bestPerDay(history, 'reps')
  return reps.length >= 2 || weighted.length === 0
    ? { metric: 'reps', points: reps }
    : { metric: 'estimate', points: weighted }
}

function bestPerDay(history: WorkoutSession[], metric: ProgressSeries['metric']): ProgressPoint[] {
  const points: ProgressPoint[] = []
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const session = history[index]
    if (!session) continue
    let best: ProgressPoint | null = null
    for (const set of session.sets) {
      if (metric === 'estimate' ? set.weight === 0 : set.weight !== 0) continue
      const value = metric === 'estimate' ? estimatedOneRepMax(set.weight, set.reps) : set.reps
      if (!best || isBetter(value, best.value)) {
        best = { date: session.date, value, weight: set.weight, reps: set.reps }
      }
    }
    if (best) points.push(best)
  }
  return points
}
