import { describe, expect, it } from 'vitest'

import { formatDuration, formatRelativeDay, formatSet, formatSets } from '@/domain/format'

describe('formatSet and formatSets', () => {
  it('writes weights with a comma and bodyweight sets as repetitions', () => {
    expect(formatSet({ weight: 72.5, reps: 8 })).toBe('72,5 kg × 8')
    expect(formatSet({ weight: 0, reps: 12 })).toBe('12 Wdh.')
  })

  it('names a repeated weight once and keeps the order', () => {
    const sets = [
      { weight: 60, reps: 8 },
      { weight: 62.5, reps: 7 },
      { weight: 62.5, reps: 6 },
      { weight: 60, reps: 10 },
    ]
    expect(formatSets(sets)).toBe('60 kg × 8; 62,5 kg × 7, 6; 60 kg × 10')
    expect(
      formatSets([
        { weight: 0, reps: 9 },
        { weight: 0, reps: 8 },
      ]),
    ).toBe('9, 8 Wdh.')
    expect(formatSets([])).toBe('')
  })
})

describe('formatRelativeDay', () => {
  it.each([
    ['2026-03-30', 'heute'],
    ['2026-03-29', 'gestern'],
    // Across the change to summer time on 29 March.
    ['2026-03-27', 'vor 3 Tagen'],
    ['2026-03-17', 'vor 13 Tagen'],
    ['2026-03-16', 'vor 2 Wochen'],
    ['2026-01-20', 'am 20.01.2026'],
    ['2026-04-02', 'am 02.04.2026'],
  ])('describes %s', (date, expected) => {
    expect(formatRelativeDay(date, '2026-03-30')).toBe(expected)
  })
})

describe('formatDuration', () => {
  it('shows minutes and seconds', () => {
    expect([0, 9, 60, 90, 600].map(formatDuration)).toEqual([
      '0:00',
      '0:09',
      '1:00',
      '1:30',
      '10:00',
    ])
  })
})
