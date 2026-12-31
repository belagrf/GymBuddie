import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'

import App from '@/App.vue'
import { createGymDataEnvelope, type Category, type WorkoutSession } from '@/domain/gymData'
import router from '@/router'
import { GYM_STORAGE_KEY } from '@/stores/gymStore'

export const TODAY = '2026-07-13'

/** Two training days: 60 × 8, 62,5 × 7, 62,5 × 6 three days ago and 57,5 × 8 a week ago. */
export const HISTORY: WorkoutSession[] = [
  {
    date: '2026-07-10',
    sets: [
      { id: 'b3', weight: 62.5, reps: 6 },
      { id: 'b2', weight: 62.5, reps: 7 },
      { id: 'b1', weight: 60, reps: 8 },
    ],
  },
  { date: '2026-07-06', sets: [{ id: 'a1', weight: 57.5, reps: 8 }] },
]

/** Push with Bankdrücken (with the given history) and Dips (never trained). */
export function pushCategory(history: WorkoutSession[] = HISTORY): Category {
  return {
    id: 'push',
    name: 'Push',
    exercises: [
      { id: 'bench', name: 'Bankdrücken', history },
      { id: 'dips', name: 'Dips', history: [] },
    ],
  }
}

export function seed(categories: Category[], updatedAt = '2026-07-12T10:00:00.000Z') {
  localStorage.setItem(
    GYM_STORAGE_KEY,
    JSON.stringify(createGymDataEnvelope(categories, updatedAt)),
  )
}

export function setToday() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 6, 13, 18, 0))
}

/** Mounts the whole app on a screen, with the router and stores it uses in production. */
export async function mountApp(path = '/') {
  const pinia = createPinia()
  setActivePinia(pinia)
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

export function button(wrapper: VueWrapper, text: string | RegExp) {
  const match = wrapper
    .findAll('button')
    .find((candidate) =>
      typeof text === 'string' ? candidate.text() === text : text.test(candidate.text()),
    )
  if (!match) throw new Error(`No button ${String(text)}`)
  return match
}

export function valueOf(wrapper: VueWrapper, selector: string) {
  return (wrapper.get(selector).element as HTMLInputElement).value
}

export function activeId() {
  return document.activeElement === document.body ? 'BODY' : document.activeElement?.id
}

/** Lets every write of the training data fail as if the storage were full. */
export function failDataWrites() {
  const original = window.localStorage.setItem.bind(window.localStorage)
  return vi.spyOn(window.localStorage, 'setItem').mockImplementation((key, value) => {
    if (key === GYM_STORAGE_KEY) throw new DOMException('Full', 'QuotaExceededError')
    original(key, value)
  })
}
