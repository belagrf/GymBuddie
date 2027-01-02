import { describe, expect, it } from 'vitest'

import type { Category, Exercise } from '@/domain/gymData'
import { currentCategory, exerciseProgress, nextExercise, weekOverview } from '@/domain/overview'

const TODAY = '2026-07-13'

/** An exercise with the given number of sets per day, newest day first. */
function exercise(id: string, days: Record<string, number> = {}): Exercise {
  return {
    id,
    name: id,
    history: Object.entries(days).map(([date, count]) => ({
      date,
      sets: Array.from({ length: count }, (_, index) => ({
        id: `${id}-${date}-${index}`,
        weight: 50,
        reps: 8,
      })),
    })),
  }
}

const category = (id: string, ...exercises: Exercise[]): Category => ({ id, name: id, exercises })

describe('exerciseProgress', () => {
  it('measures today against the last training day', () => {
    const progress = (days: Record<string, number>) => exerciseProgress(exercise('e', days), TODAY)
    expect(progress({})).toEqual({ done: 0, planned: 0, complete: false })
    expect(progress({ '2026-07-10': 3 })).toEqual({ done: 0, planned: 3, complete: false })
    expect(progress({ [TODAY]: 2, '2026-07-10': 3 })).toEqual({
      done: 2,
      planned: 3,
      complete: false,
    })
    expect(progress({ [TODAY]: 4, '2026-07-10': 3 })).toEqual({
      done: 4,
      planned: 4,
      complete: true,
    })
    expect(progress({ [TODAY]: 1 })).toEqual({ done: 1, planned: 1, complete: true })
  })
})

describe('nextExercise', () => {
  const push = category(
    'push',
    exercise('a'),
    exercise('b', { [TODAY]: 3, '2026-07-10': 3 }),
    exercise('c', { '2026-07-10': 3 }),
  )

  it('goes on in plan order and then returns to what was left out', () => {
    expect(nextExercise(push, TODAY)?.id).toBe('a')
    expect(nextExercise(push, TODAY, 'a')?.id).toBe('c')
    expect(nextExercise(push, TODAY, 'c')?.id).toBe('a')
  })

  it('ends when everything is done', () => {
    expect(nextExercise(category('x', exercise('a', { [TODAY]: 1 })), TODAY)).toBeUndefined()
  })
})

describe('currentCategory', () => {
  const plan = (push?: string, pull?: string, legs?: string) =>
    [push, pull, legs].map((date, index) =>
      category(`${index}`, exercise(`e${index}`, date ? { [date]: 3 } : {})),
    )

  it('follows the order of the plan after the last training', () => {
    expect(currentCategory(plan('2026-07-06', '2026-07-08', '2026-07-10'), TODAY)?.id).toBe('0')
    expect(currentCategory(plan('2026-07-10', '2026-07-06', '2026-07-08'), TODAY)?.id).toBe('1')
    expect(currentCategory(plan('2026-07-10'), TODAY)?.id).toBe('1')
  })

  it('stays with the category being trained today', () => {
    expect(currentCategory(plan('2026-07-10', TODAY, '2026-07-08'), TODAY)?.id).toBe('1')
  })

  it('starts with the first one and skips categories without exercises', () => {
    expect(currentCategory([], TODAY)).toBeUndefined()
    expect(currentCategory(plan(), TODAY)?.id).toBe('0')
    expect(currentCategory([category('empty'), ...plan()], TODAY)?.id).toBe('0')
    expect(currentCategory([category('empty')], TODAY)?.id).toBe('empty')
  })
})

describe('weekOverview', () => {
  it('runs from Monday to Sunday, across the end of a month', () => {
    const push = category('push', exercise('a', { '2026-07-01': 3, '2026-06-29': 1 }))
    const week = weekOverview([push], '2026-07-02')
    expect(week.map(({ date }) => date)).toEqual([
      '2026-06-29',
      '2026-06-30',
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-05',
    ])
    expect(week.map((day) => day.category?.id)).toEqual([
      'push',
      undefined,
      'push',
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(week.find(({ isToday }) => isToday)).toMatchObject({ weekday: 'Do', dayOfMonth: 2 })
  })

  it('keeps Sunday in the week that is ending', () => {
    expect(weekOverview([], '2026-07-05')[0]?.date).toBe('2026-06-29')
    expect(weekOverview([], '2026-07-06')[0]?.date).toBe('2026-07-06')
  })
})
