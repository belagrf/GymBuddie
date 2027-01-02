import { describe, expect, it } from 'vitest'

import { CATEGORY_COLORS, COLOR_VALUES, assignColors, nextColor } from '@/domain/colors'
import { parseGymData, type Category } from '@/domain/gymData'

const category = (id: string, color?: Category['color']): Category => ({
  id,
  name: id,
  ...(color ? { color } : {}),
  exercises: [],
})

/** Contrast of black text on a color, WCAG 2. */
function contrastWithBlack(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05) / 0.05
}

describe('category colors', () => {
  it('gives categories without a color one that is still free', () => {
    const categories = [category('a'), category('b', 'yellow'), category('c')]
    assignColors(categories)
    expect(categories.map(({ color }) => color)).toEqual(['blue', 'yellow', 'orange'])
  })

  it('repeats the colors evenly once all are taken', () => {
    const categories = CATEGORY_COLORS.map((color) => category(color, color))
    expect(nextColor(categories)).toBe('yellow')
    expect(nextColor([...categories, category('x', 'yellow')])).toBe('blue')
  })

  it('keeps black text readable on every color', () => {
    for (const color of CATEGORY_COLORS) {
      expect(contrastWithBlack(COLOR_VALUES[color].hex), color).toBeGreaterThan(8)
    }
  })

  it('reads known colors and bars from saved data and ignores unknown ones quietly', () => {
    const parse = (color: string, barKg: number) => {
      const exercises = [{ id: 'e', name: 'Curls', barKg, history: [] }]
      const result = parseGymData(
        JSON.stringify({
          app: 'GymBuddie',
          version: 2,
          updatedAt: '2026-07-12T10:00:00.000Z',
          categories: [{ id: 'c', name: 'Pull', color, exercises }],
        }),
      )
      if (!result.ok) throw new Error(result.error)
      return result
    }
    expect(parse('green', 10).categories[0]).toMatchObject({
      color: 'green',
      exercises: [{ barKg: 10 }],
    })
    const unknown = parse('beige', 12)
    expect(unknown.issues).toEqual([])
    expect(unknown.categories[0]).not.toHaveProperty('color')
    expect(unknown.categories[0]?.exercises[0]).not.toHaveProperty('barKg')
  })
})
