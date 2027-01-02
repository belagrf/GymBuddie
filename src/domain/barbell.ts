/** Plates of a usual gym, heaviest first, the way they go onto the bar. */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const
export type Plate = (typeof PLATES)[number]

export const BAR_WEIGHTS = [20, 15, 10] as const
export const DEFAULT_BAR = 20

/** 0 stands for "no barbell". */
export function isValidBar(value: unknown): value is number {
  return value === 0 || BAR_WEIGHTS.some((weight) => weight === value)
}

const BARBELL = /langhantel|bankdrücken|kniebeuge|kreuzheben|bench ?press|squat|deadlift/i
const OTHER_EQUIPMENT =
  /kurzhantel|\bkh\b|dumbbell|maschine|machine|kabel|cable|multipresse|smith|kettlebell|goblet|bulgar|einbein|pistol|hack/i

/** The bar for an exercise without a choice of its own, judged by its name. */
export function guessBar(name: string): number {
  return BARBELL.test(name) && !OTHER_EQUIPMENT.test(name) ? DEFAULT_BAR : 0
}

export function barFor(exercise: { name: string; barKg?: number }): number {
  return exercise.barKg ?? guessBar(exercise.name)
}

/**
 * The plates for each side, or null when the weight cannot be put on the bar: lighter than the bar
 * itself, or between the smallest plates.
 */
export function platesPerSide(total: number, bar: number): Plate[] | null {
  // In thousandths, so 1,25 kg steps stay exact.
  let rest = Math.round((total - bar) * 500)
  if (rest < 0) return null
  const plates: Plate[] = []
  for (const plate of PLATES) {
    while (rest >= plate * 1_000) {
      plates.push(plate)
      rest -= plate * 1_000
    }
  }
  return rest === 0 ? plates : null
}
