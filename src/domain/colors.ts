import type { Category } from './gymData'

/**
 * Every category owns one color. It fills the category on the home screen and stays with the user
 * through each of its exercises. All of them are light enough for black text (at least 8:1).
 */
export const CATEGORY_COLORS = ['yellow', 'blue', 'orange', 'green', 'purple', 'pink'] as const

export type CategoryColor = (typeof CATEGORY_COLORS)[number]

export const COLOR_VALUES: Record<CategoryColor, { label: string; hex: string }> = {
  yellow: { label: 'Gelb', hex: '#ffc928' },
  blue: { label: 'Blau', hex: '#62b8ff' },
  orange: { label: 'Orange', hex: '#ff8a5c' },
  green: { label: 'Grün', hex: '#4fd694' },
  purple: { label: 'Lila', hex: '#b49dff' },
  pink: { label: 'Rosa', hex: '#ff94c6' },
}

export function isCategoryColor(value: unknown): value is CategoryColor {
  return CATEGORY_COLORS.some((color) => color === value)
}

/** The first color no other category uses yet; once all are taken they repeat in order. */
export function nextColor(categories: Pick<Category, 'color'>[]): CategoryColor {
  const counts = new Map(CATEGORY_COLORS.map((color) => [color, 0]))
  for (const { color } of categories) if (color) counts.set(color, (counts.get(color) ?? 0) + 1)
  const fewest = Math.min(...counts.values())
  return CATEGORY_COLORS.find((color) => counts.get(color) === fewest) ?? 'yellow'
}

/** Gives categories from before there were colors one of their own. */
export function assignColors(categories: Category[]) {
  for (const category of categories) category.color ??= nextColor(categories)
}

/** Sets --day, which `on-day`, `bg-day` and the chart use. */
export function dayStyle(color: CategoryColor | undefined) {
  return { '--day': COLOR_VALUES[color ?? 'yellow'].hex }
}
