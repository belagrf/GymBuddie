import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { WorkoutSession } from '@/domain/gymData'
import router from '@/router'
import { useGymStore } from '@/stores/gymStore'
import { useRestTimerStore } from '@/stores/restTimerStore'
import { useSettingsStore } from '@/stores/settingsStore'
import {
  HISTORY,
  TODAY,
  activeId,
  button,
  failDataWrites,
  mountApp,
  pushCategory,
  seed,
  setToday,
  valueOf,
} from '../support'

let wrapper: VueWrapper

function todaysSets() {
  const history = useGymStore().locateExercise('bench')?.exercise.history ?? []
  return history.find((session) => session.date === TODAY)?.sets ?? []
}

async function open(history?: WorkoutSession[], path = '/uebung/bench') {
  seed([pushCategory(history)])
  wrapper = await mountApp(path)
}

async function submit() {
  await wrapper.get('form[aria-label="Satz eintragen"]').trigger('submit')
  await flushPromises()
}

async function logSet(weight: string, reps: string) {
  await wrapper.get('#set-weight').setValue(weight)
  await wrapper.get('#set-reps').setValue(reps)
  await submit()
}

/** Moves past the window in which a second tap counts as a double tap. */
function wait(seconds: number) {
  vi.setSystemTime(Date.now() + seconds * 1_000)
}

/** What each set tile says, e.g. "Satz 1: 60 kg × 8 zuletzt". */
function tiles() {
  return wrapper
    .findAll('ol[aria-label="Sätze von heute"] > li')
    .map((tile) => tile.text().replace(/\s+/g, ' '))
}

beforeEach(() => {
  localStorage.clear()
  setToday()
})

afterEach(async () => {
  wrapper.unmount()
  vi.useRealTimers()
  await router.push('/')
})

describe('logging sets', () => {
  it('shows last time beside today and fills in the next set', async () => {
    await open()

    expect(wrapper.get('h1').text()).toBe('Bankdrücken')
    expect(wrapper.text()).toContain('Übung 1 von 2 in Push')
    expect(wrapper.text()).toContain('Zuletzt vor 3 Tagen')
    expect(tiles()).toEqual([
      'Satz 1, jetzt dran: 60 kg × 8zuletzt',
      'Satz 2: 62,5 kg × 7zuletzt',
      'Satz 3: 62,5 kg × 6zuletzt',
    ])
    expect(valueOf(wrapper, '#set-weight')).toBe('60')
    expect(valueOf(wrapper, '#set-reps')).toBe('8')
  })

  it('repeats the whole last training with one tap per set', async () => {
    await open()
    for (let set = 0; set < 3; set += 1) {
      await submit()
      wait(90)
    }

    expect(tiles()).toEqual([
      'Satz 1: 60 kg × 8wie zuletzt von heute ändern',
      'Satz 2: 62,5 kg × 7wie zuletzt von heute ändern',
      'Satz 3: 62,5 kg × 6wie zuletzt von heute ändern',
    ])
  })

  it('compares each set with the same one of last time', async () => {
    await open()
    await logSet('57,5', '8')
    await logSet('62,5', '6')
    await logSet('65', '5')
    await logSet('40', '12')

    expect(tiles()).toEqual([
      'Satz 1: 57,5 kg × 8−2,5 kg von heute ändern',
      'Satz 2: 62,5 kg × 6−1 Wdh. von heute ändern',
      'Satz 3: 65 kg × 5Rekord von heute ändern',
      'Satz 4: 40 kg × 12neu dazu von heute ändern',
    ])
  })

  it('shows the plates for a barbell exercise and follows the weight', async () => {
    await open()
    expect(wrapper.text()).toContain('Pro Seite 20 kg')
    await wrapper.get('[aria-label="Gewicht um 2,5 kg erhöhen"]').trigger('click')
    expect(wrapper.text()).toContain('Pro Seite 20 + 1,25 kg')
    await wrapper.get('#set-weight').setValue('59')
    expect(wrapper.text()).toContain('nicht genau steckbar')
    await wrapper.get('#set-weight').setValue('20')
    expect(wrapper.text()).toContain('Nur die Stange')
    await wrapper.get('#set-weight').setValue('15')
    expect(wrapper.text()).toContain('Leichter als die Stange (20 kg)')
    await wrapper.get('#set-weight').setValue('')
    expect(wrapper.get('.barbell').text()).toBe('')
    wrapper.unmount()

    await open(undefined, '/uebung/dips')
    expect(wrapper.find('.barbell').exists()).toBe(false)
  })

  it('carries a heavier start over to the following sets', async () => {
    await open()
    await logSet('65', '8')

    expect(valueOf(wrapper, '#set-weight')).toBe('67,5')
    expect(valueOf(wrapper, '#set-reps')).toBe('7')
  })

  it('starts empty for an exercise without any set', async () => {
    await open(undefined, '/uebung/dips')

    expect(tiles()).toEqual(['Satz 1, jetzt dran: Satz 1jetzt'])
    expect(wrapper.text()).toContain('Trag deinen ersten Satz ein.')
    await submit()
    expect(wrapper.get('#set-weight').attributes('aria-invalid')).toBe('true')
    expect(activeId()).toBe('set-weight')
  })

  it('ignores a double tap but accepts a quick set with other values', async () => {
    await open()
    await submit()
    await submit()
    expect(todaysSets()).toHaveLength(1)

    await logSet('62,5', '5')
    expect(todaysSets()).toHaveLength(2)

    wait(2)
    await submit()
    expect(todaysSets()).toHaveLength(3)
  })

  it('steps weight by the configured amount and repetitions by one, within limits', async () => {
    seed([pushCategory()])
    wrapper = await mountApp('/uebung/bench')
    useSettingsStore().update({ weightStep: 1.25 })
    await flushPromises()

    await wrapper.get('[aria-label="Gewicht um 1,25 kg erhöhen"]').trigger('click')
    expect(valueOf(wrapper, '#set-weight')).toBe('61,25')
    await wrapper.get('#set-weight').setValue('0,5')
    await wrapper.get('[aria-label="Gewicht um 1,25 kg verringern"]').trigger('click')
    expect(valueOf(wrapper, '#set-weight')).toBe('0')

    await wrapper.get('[aria-label="Eine Wiederholung mehr"]').trigger('click')
    expect(valueOf(wrapper, '#set-reps')).toBe('9')
    await wrapper.get('#set-reps').setValue('1')
    await wrapper.get('[aria-label="Eine Wiederholung weniger"]').trigger('click')
    expect(valueOf(wrapper, '#set-reps')).toBe('1')
  })

  it('moves from weight to repetitions on Enter and to the save button after saving', async () => {
    await open()
    await wrapper.get('#set-weight').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(activeId()).toBe('set-reps')
    expect(todaysSets()).toHaveLength(0)

    await submit()
    expect(activeId()).toBe('save-set')
  })

  it('marks only the invalid field and links its message', async () => {
    await open()
    await wrapper.get('#set-reps').setValue('8,5')
    await submit()

    expect(wrapper.get('#set-weight').attributes('aria-invalid')).toBe('false')
    expect(wrapper.get('#set-reps').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('#set-reps').attributes('aria-describedby')).toBe('set-reps-error')
    expect(wrapper.get('#set-reps-error').text()).toContain('ganze Wiederholungen')
    expect(activeId()).toBe('set-reps')
  })

  it('explains a failed save and keeps the values and the free slot', async () => {
    await open()
    failDataWrites()
    await logSet('70', '5')

    expect(wrapper.get('form [role="alert"]').text()).toContain('nicht gespeichert')
    expect(valueOf(wrapper, '#set-weight')).toBe('70')
    expect(valueOf(wrapper, '#set-reps')).toBe('5')
    expect(todaysSets()).toHaveLength(0)
    expect(wrapper.text()).not.toContain('Satz 1 gespeichert')
  })

  it('explains a failed save of the untouched suggestion and a failed undo', async () => {
    await open()
    const blockedWrites = failDataWrites()
    await submit()
    expect(wrapper.get('form [role="alert"]').text()).toContain('nicht gespeichert')
    expect(wrapper.text()).toContain('Satz 1 speichern')
    expect(useRestTimerStore().running).toBe(false)

    blockedWrites.mockRestore()
    await submit()
    expect(wrapper.find('form [role="alert"]').exists()).toBe(false)
    expect(todaysSets()).toHaveLength(1)

    failDataWrites()
    await button(wrapper, 'Rückgängig').trigger('click')
    await flushPromises()
    expect(wrapper.get('form [role="alert"]').text()).toContain('nicht entfernt')
    expect(todaysSets()).toHaveLength(1)
  })

  it('confirms the set and takes it back on request', async () => {
    await open()
    await logSet('55', '5')
    expect(wrapper.text()).toContain('Satz 1 gespeichert: 55 kg × 5')

    await button(wrapper, 'Rückgängig').trigger('click')
    await flushPromises()

    expect(todaysSets()).toHaveLength(0)
    expect(wrapper.text()).toContain('Satz wieder entfernt.')
    expect(useRestTimerStore().running).toBe(false)
    // Back to the suggestion of an untouched first set.
    expect(valueOf(wrapper, '#set-weight')).toBe('60')
    expect(activeId()).toBe('save-set')
  })

  it('leads to the next exercise once all sets of last time are done', async () => {
    await open()
    for (let set = 0; set < 2; set += 1) {
      await submit()
      wait(90)
    }
    expect(wrapper.text()).not.toContain('Weiter mit')
    await submit()

    const next = wrapper.findAll('a').find((link) => link.text() === 'Weiter mit Dips')
    await next?.trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Dips')
    expect(activeId()).toBe('screen-title')

    // The last exercise of the day closes the training.
    await logSet('0', '10')
    await button(wrapper, 'Training beenden').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('home'))
    await flushPromises()
    expect(wrapper.text()).toContain('Geschafft für heute.')
  })
})

describe('records', () => {
  it('names a new record and marks its tile', async () => {
    await open()
    await logSet('65', '5')

    expect(wrapper.text()).toContain('Neuer Rekord: 65 kg × 5')
    expect(tiles()[0]).toBe('Satz 1: 65 kg × 5Rekord von heute ändern')
  })

  it('tells an estimated maximum from a heavier weight', async () => {
    await open()
    await logSet('62,5', '9')
    expect(wrapper.text()).toContain('Neuer Rekord: Maximum ca. 81,5 kg')
  })

  it('stays quiet for an ordinary set and the very first one', async () => {
    await open()
    await logSet('50', '5')
    expect(wrapper.text()).not.toContain('Neuer Rekord')
    wrapper.unmount()

    await open(undefined, '/uebung/dips')
    await logSet('0', '12')
    expect(wrapper.text()).toContain('Satz 1 gespeichert: 12 Wdh.')
    expect(wrapper.text()).not.toContain('Neuer Rekord')
  })
})

describe('rest', () => {
  it('starts after saving, unless switched off', async () => {
    await open()
    await submit()
    expect(useRestTimerStore().remainingSeconds).toBe(90)
    useRestTimerStore().stop()

    useSettingsStore().update({ restAutoStart: false })
    wait(5)
    await submit()
    expect(useRestTimerStore().running).toBe(false)

    await wrapper.get('[aria-label^="Pause starten"]').trigger('click')
    expect(useRestTimerStore().running).toBe(true)
  })

  it('uses the duration of the exercise over the general one', async () => {
    await open()
    await wrapper.get('#edit-exercise-btn').trigger('click')
    await wrapper.get('#edit-exercise-rest').setValue(180)
    await wrapper.get('form[aria-labelledby="edit-exercise-title"]').trigger('submit')
    await flushPromises()

    await submit()
    expect(useRestTimerStore().remainingSeconds).toBe(180)
  })
})

describe('changing sets', () => {
  it('edits a set of today in place and returns focus to it', async () => {
    await open()
    await submit()
    const id = todaysSets()[0]!.id

    await wrapper.get(`#set-${id}`).trigger('click')
    await flushPromises()
    expect(activeId()).toBe(`edit-weight-${id}`)

    await wrapper.get(`#edit-weight-${id}`).setValue('59')
    await wrapper.get('form[aria-label="Satz 1 von heute ändern"]').trigger('submit')
    await flushPromises()

    expect(tiles()[0]).toBe('Satz 1: 59 kg × 8−1 kg von heute ändern')
    expect(activeId()).toBe(`set-${id}`)
  })

  it('deletes a set of today and continues with the logger', async () => {
    await open()
    await submit()
    const id = todaysSets()[0]!.id
    await wrapper.get(`#set-${id}`).trigger('click')
    await wrapper.get(`#delete-set-${id}`).trigger('click')
    await button(wrapper, 'Löschen').trigger('click')
    await flushPromises()

    expect(todaysSets()).toHaveLength(0)
    expect(wrapper.get('form[aria-label="Satz eintragen"]').isVisible()).toBe(true)
    expect(activeId()).toBe('save-set')
  })

  it('swaps the logger for the editor and back, also when the set disappears', async () => {
    await open()
    await submit()
    const id = todaysSets()[0]!.id
    const logger = wrapper.get('form[aria-label="Satz eintragen"]')
    await wrapper.get(`#set-${id}`).trigger('click')
    expect(logger.isVisible()).toBe(false)

    // For example deleted in another tab.
    useGymStore().deleteSet('bench', id)
    await flushPromises()
    expect(wrapper.find('form[aria-label="Satz 1 von heute ändern"]').exists()).toBe(false)
    expect(logger.isVisible()).toBe(true)
  })

  it('keeps the editor open with a message when a change is invalid or cannot be saved', async () => {
    await open()
    await submit()
    const id = todaysSets()[0]!.id
    await wrapper.get(`#set-${id}`).trigger('click')
    const form = wrapper.get('form[aria-label="Satz 1 von heute ändern"]')

    await wrapper.get(`#edit-reps-${id}`).setValue('0')
    await form.trigger('submit')
    expect(wrapper.get(`#edit-reps-${id}-error`).text()).toContain('ganze Wiederholungen')

    failDataWrites()
    await wrapper.get(`#edit-reps-${id}`).setValue('9')
    await form.trigger('submit')
    expect(form.get('[role="alert"]').text()).toContain('nicht geändert')
  })

  it('deletes a set of an earlier day only after confirmation', async () => {
    await open()
    await wrapper.get('#session-2026-07-10').trigger('click')
    expect(wrapper.get('#set-b1').attributes('aria-label')).toBe(
      'Satz 1: 60 kg × 8 vom 10.07.2026 ändern',
    )

    await wrapper.get('#set-b1').trigger('click')
    await wrapper.get('#delete-set-b1').trigger('click')
    await flushPromises()
    expect(activeId()).toBe('delete-cancel-b1')

    await button(wrapper, 'Löschen').trigger('click')
    await flushPromises()
    const session = useGymStore().locateExercise('bench')?.exercise.history[0]
    expect(session?.sets.map((set) => set.id)).toEqual(['b3', 'b2'])
    expect(activeId()).toBe('session-2026-07-10')
  })

  it('keeps focus on the page when the last set of a day is deleted', async () => {
    await open()
    await wrapper.get('#session-2026-07-06').trigger('click')
    await wrapper.get('#set-a1').trigger('click')
    await wrapper.get('#delete-set-a1').trigger('click')
    await button(wrapper, 'Löschen').trigger('click')
    await flushPromises()

    expect(wrapper.find('#session-2026-07-06').exists()).toBe(false)
    expect(activeId()).toBe('history-heading')
  })
})

describe('history and progress', () => {
  it('lists five earlier days, reveals ten more at a time and moves focus to them', async () => {
    const days = Array.from({ length: 18 }, (_, index) => ({
      date: `2026-06-${String(30 - index).padStart(2, '0')}`,
      sets: [{ id: `d${index}`, weight: 60, reps: 8 }],
    }))
    await open(days)
    const sessions = () => wrapper.findAll('[id^="session-"]')
    expect(sessions()).toHaveLength(5)

    await button(wrapper, /^Ältere Einheiten anzeigen \(13 weitere\)/).trigger('click')
    await flushPromises()
    expect(sessions()).toHaveLength(15)
    expect(activeId()).toBe('session-2026-06-25')
  })

  it('shows the curve from the second training day on', async () => {
    await open([HISTORY[1]!])
    expect(wrapper.find('figure').exists()).toBe(false)
    expect(wrapper.text()).toContain('Ab dem zweiten Trainingstag')

    await submit()
    expect(wrapper.find('figure svg').exists()).toBe(true)
  })
})

describe('changing the exercise', () => {
  const form = () => wrapper.get('form[aria-labelledby="edit-exercise-title"]')

  it('edits name and link without touching the history', async () => {
    await open()
    await wrapper.get('#edit-exercise-btn').trigger('click')
    await flushPromises()
    expect(activeId()).toBe('edit-exercise-name')

    await wrapper.get('#edit-exercise-name').setValue('Schrägbankdrücken')
    await wrapper.get('#edit-exercise-url').setValue('javascript:alert(1)')
    await form().trigger('submit')
    expect(wrapper.get('#edit-exercise-url').attributes('aria-invalid')).toBe('true')

    await wrapper.get('#edit-exercise-url').setValue('youtube.com/watch?v=1')
    await form().trigger('submit')
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Schrägbankdrücken')
    expect(useGymStore().locateExercise('bench')?.exercise).toMatchObject({
      videoUrl: 'https://youtube.com/watch?v=1',
      history: HISTORY,
    })
    expect(activeId()).toBe('edit-exercise-btn')
  })

  it('saves a chosen barbell, and no guess', async () => {
    await open()
    await wrapper.get('#edit-exercise-btn').trigger('click')
    expect(valueOf(wrapper, '#edit-exercise-bar')).toBe('20')
    await form().trigger('submit')
    await flushPromises()
    const exercise = () => useGymStore().locateExercise('bench')?.exercise
    expect(exercise()).not.toHaveProperty('barKg')

    await wrapper.get('#edit-exercise-btn').trigger('click')
    await wrapper.get('#edit-exercise-bar').setValue(0)
    await form().trigger('submit')
    await flushPromises()
    expect(exercise()?.barKg).toBe(0)
    expect(wrapper.find('.barbell').exists()).toBe(false)
  })

  it('moves the exercise to another category', async () => {
    seed([pushCategory(), { id: 'pull', name: 'Pull', exercises: [] }])
    wrapper = await mountApp('/uebung/bench')
    await wrapper.get('#edit-exercise-btn').trigger('click')
    await wrapper.get('#edit-exercise-category').setValue('pull')
    await form().trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Übung 1 von 1 in Pull')
    const [push, pull] = useGymStore().categories
    expect(push?.exercises.map((exercise) => exercise.id)).toEqual(['dips'])
    expect(pull?.exercises.map((exercise) => exercise.id)).toEqual(['bench'])
  })

  it('deletes the exercise after confirmation and returns to the plan', async () => {
    await open()
    await wrapper.get('#edit-exercise-btn').trigger('click')
    await wrapper.get('#delete-exercise').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('„Bankdrücken“ mit 2 Trainingstagen löschen?')
    expect(activeId()).toBe('delete-exercise-cancel')

    await button(wrapper, 'Endgültig löschen').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('home'))
    await flushPromises()
    expect(wrapper.find('#exercise-link-bench').exists()).toBe(false)
    expect(activeId()).toBe('screen-title')
  })

  it('explains a missing exercise instead of showing an empty screen', async () => {
    await open(undefined, '/uebung/gone')
    expect(wrapper.get('h1').text()).toBe('Übung nicht gefunden')
    await button(wrapper, 'Zum Trainingsplan').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('home'))
  })
})
