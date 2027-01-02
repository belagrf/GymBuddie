import { dayNumber } from './format'
import type { Category, Exercise } from './gymData'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const

export interface ExerciseProgress {
  done: number
  /** Last time's number of sets, or today's once it is higher. */
  planned: number
  complete: boolean
}

/** How far an exercise is today, measured against the last training day. */
export function exerciseProgress({ history }: Exercise, today: string): ExerciseProgress {
  const done = history.find((session) => session.date === today)?.sets.length ?? 0
  const last = history.find((session) => session.date !== today)?.sets.length ?? 0
  return { done, planned: Math.max(done, last), complete: done > 0 && done >= last }
}

/** The exercise to do next: after the given one in plan order, then whatever was left out. */
export function nextExercise(
  category: Category,
  today: string,
  afterId?: string,
): Exercise | undefined {
  const start = category.exercises.findIndex(({ id }) => id === afterId) + 1
  const ahead = [...category.exercises.slice(start), ...category.exercises.slice(0, start)]
  return ahead.find(
    (exercise) => exercise.id !== afterId && !exerciseProgress(exercise, today).complete,
  )
}

function lastTrained(category: Category): string {
  return category.exercises.reduce((newest, { history }) => {
    const date = history[0]?.date ?? ''
    return date > newest ? date : newest
  }, '')
}

/**
 * The category to open: the one being trained today, otherwise the one after the last trained.
 * The order of the plan is the rotation, so after the last category it starts over.
 */
export function currentCategory(categories: Category[], today: string): Category | undefined {
  const trainable = categories.filter(({ exercises }) => exercises.length > 0)
  let latest = -1
  let latestDate = ''
  trainable.forEach((category, index) => {
    const date = lastTrained(category)
    if (date && date >= latestDate) {
      latest = index
      latestDate = date
    }
  })
  if (latestDate === today) return trainable[latest]
  return trainable[(latest + 1) % Math.max(1, trainable.length)] ?? categories[0]
}

export interface WeekDay {
  date: string
  weekday: (typeof WEEKDAYS)[number]
  dayOfMonth: number
  /** The category trained on this day; the later one in the plan if there were several. */
  category: Category | undefined
  isToday: boolean
}

/** Monday to Sunday of the current week with what was trained on each day. */
export function weekOverview(categories: Category[], today: string): WeekDay[] {
  const todayNumber = dayNumber(today)
  // Day 0 was a Thursday, so +3 makes Monday the first day of the week.
  const monday = todayNumber - ((todayNumber + 3) % 7)
  return WEEKDAYS.map((weekday, index) => {
    const date = new Date((monday + index) * DAY_MS)
    const key = date.toISOString().slice(0, 10)
    return {
      date: key,
      weekday,
      dayOfMonth: date.getUTCDate(),
      category: categories
        .filter(({ exercises }) =>
          exercises.some(({ history }) => history.some((session) => session.date === key)),
        )
        .at(-1),
      isToday: key === today,
    }
  })
}
