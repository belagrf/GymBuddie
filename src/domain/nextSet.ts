export interface SetValues {
  weight: number
  reps: number
}

const MAX_DECIMALS = 1_000

/**
 * What the next set will most likely be, so saving it takes one tap. Both lists are in workout
 * order. It follows last time's set at the same position and carries over how much heavier or
 * lighter today's previous set was: after 75 kg instead of 72,5 kg it stays at 75 kg, and a
 * pyramid keeps its steps.
 */
export function suggestNextSet(today: SetValues[], previous: SetValues[]): SetValues | null {
  const lastToday = today.at(-1)
  const planned = previous[today.length]
  if (!lastToday) return planned ? { weight: planned.weight, reps: planned.reps } : null

  const plannedBefore = previous[today.length - 1]
  if (!planned || !plannedBefore) return { weight: lastToday.weight, reps: lastToday.reps }

  const weight = planned.weight + lastToday.weight - plannedBefore.weight
  return {
    // Weights such as 1,1 kg steps would otherwise pick up floating-point noise.
    weight: Math.max(0, Math.round(weight * MAX_DECIMALS) / MAX_DECIMALS),
    reps: planned.reps,
  }
}
