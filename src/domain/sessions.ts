import type { SetEntry, WorkoutSession } from './gymData'

/** The sets of a session in the order they were done; they are stored newest first. */
export function setsInOrder(session: WorkoutSession | undefined): SetEntry[] {
  return session ? [...session.sets].reverse() : []
}

/** Separates today's session from the earlier ones, which stay newest first. */
export function splitHistory(
  history: WorkoutSession[],
  today: string,
): { current: WorkoutSession | undefined; earlier: WorkoutSession[] } {
  return {
    current: history.find((session) => session.date === today),
    earlier: history.filter((session) => session.date !== today),
  }
}
