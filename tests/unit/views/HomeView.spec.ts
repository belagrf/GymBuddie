import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import router from '@/router'
import { useGymStore } from '@/stores/gymStore'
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
} from '../support'

let wrapper: VueWrapper

beforeEach(() => {
  localStorage.clear()
  setToday()
})

afterEach(async () => {
  wrapper.unmount()
  vi.useRealTimers()
  await router.push('/')
})

async function submitCategory(name: string) {
  await wrapper.get('#new-category').setValue(name)
  await wrapper.get('#new-category').element.closest('form')?.requestSubmit()
  await flushPromises()
}

async function submitExercise(categoryId: string, name: string) {
  await wrapper.get(`#new-exercise-${categoryId}-name`).setValue(name)
  await wrapper.get(`form[aria-labelledby="new-exercise-${categoryId}-title"]`).trigger('submit')
  await flushPromises()
}

describe('building a plan', () => {
  it('goes from the first category straight to its exercises', async () => {
    wrapper = await mountApp()
    await submitCategory('Push')

    const id = useGymStore().categories[0]!.id
    expect(activeId()).toBe(`new-exercise-${id}-name`)

    await submitExercise(id, 'Bankdrücken')
    expect(wrapper.text()).toContain('„Bankdrücken“ hinzugefügt.')
    // Ready for the next one.
    expect(activeId()).toBe(`new-exercise-${id}-name`)
    await submitExercise(id, 'Dips')

    await button(wrapper, 'Fertig').trigger('click')
    await flushPromises()
    expect(activeId()).toBe(`add-exercise-${id}`)
    expect(useGymStore().categories[0]?.exercises.map(({ name }) => name)).toEqual([
      'Bankdrücken',
      'Dips',
    ])
  })

  it('adds a typed exercise on "Fertig" instead of dropping it', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()
    await wrapper.get('#add-exercise-push').trigger('click')
    await wrapper.get('#new-exercise-push-name').setValue('Fliegende')
    await button(wrapper, 'Fertig').trigger('click')
    await flushPromises()

    expect(useGymStore().categories[0]?.exercises.at(-1)?.name).toBe('Fliegende')
    expect(activeId()).toBe('add-exercise-push')
  })

  it('asks for missing names and explains an invalid link', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()

    await wrapper.get('#add-exercise-push').trigger('click')
    await submitExercise('push', '  ')
    expect(wrapper.get('#new-exercise-push-name-error').text()).toContain('Namen für die Übung')
    expect(activeId()).toBe('new-exercise-push-name')

    await wrapper.get('#new-exercise-push-url').setValue('kein link')
    await submitExercise('push', 'Fliegende')
    expect(wrapper.get('#new-exercise-push-url-error').text()).toContain('gültige Webadresse')

    await wrapper.get('#add-category').trigger('click')
    await flushPromises()
    expect(activeId()).toBe('new-category')
    await submitCategory(' ')
    expect(wrapper.get('#new-category-error').text()).toContain('Namen für die Kategorie')
  })

  it('keeps the typed names when saving fails', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()
    failDataWrites()

    await wrapper.get('#add-exercise-push').trigger('click')
    await submitExercise('push', 'Fliegende')
    expect(wrapper.get('form [role="alert"]').text()).toContain('voll')
    expect((wrapper.get('#new-exercise-push-name').element as HTMLInputElement).value).toBe(
      'Fliegende',
    )

    await wrapper.get('#add-category').trigger('click')
    await submitCategory('Pull')
    expect(wrapper.get('#new-category-error').text()).toContain('voll')
    expect(useGymStore().categories).toHaveLength(1)
  })

  it('adds a further category at the end and opens its exercise form', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()
    await wrapper.get('#add-category').trigger('click')
    await submitCategory('Beine')

    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual([
      expect.stringContaining('Push'),
      'Beine',
    ])
    expect(activeId()).toBe(`new-exercise-${useGymStore().categories[1]?.id}-name`)
  })
})

describe('the plan', () => {
  it('shows when a category was trained and what was done', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()

    expect(wrapper.get('#category-toggle-push').text()).toContain('vor 3 Tagen')
    expect(wrapper.get('#exercise-link-bench').text()).toBe('Bankdrücken60 kg × 8; 62,5 kg × 7, 6')
    expect(wrapper.get('#exercise-link-dips').text()).toBe('DipsNoch keine Sätze')
  })

  it('names the day only for exercises that differ from the rest', async () => {
    const category = pushCategory()
    category.exercises[1]!.history = [HISTORY[1]!]
    seed([category])
    wrapper = await mountApp()

    expect(wrapper.get('#exercise-link-bench').text()).not.toContain('Tagen')
    expect(wrapper.get('#exercise-link-dips').text()).toContain('Vor 7 Tagen: 57,5 kg × 8')
  })

  it('keeps the date of a skipped exercise after the others are done today', async () => {
    const session = (id: string, date: string) => ({ date, sets: [{ id, weight: 60, reps: 8 }] })
    const category = pushCategory([session('t', TODAY), session('l', '2026-07-10')])
    category.exercises[1]!.history = [session('o', '2026-06-15')]
    seed([category])
    wrapper = await mountApp()
    expect(wrapper.get('#exercise-link-dips').text()).toContain('Vor 4 Wochen: 60 kg × 8')
  })

  it('counts today and marks finished exercises', async () => {
    seed([pushCategory([{ date: TODAY, sets: [{ id: 't', weight: 60, reps: 8 }] }, ...HISTORY])])
    wrapper = await mountApp()

    expect(wrapper.get('#exercise-link-bench').text()).toContain('Heute: 60 kg × 8')
    // One set of three from last time.
    expect(wrapper.get('#exercise-link-bench').text()).not.toContain('geschafft')
    expect(wrapper.text()).toContain('Weiter mit Bankdrücken')
  })

  it('shows the week with the category of each training day', async () => {
    seed([pushCategory([{ date: TODAY, sets: [{ id: 't', weight: 60, reps: 8 }] }, ...HISTORY])])
    wrapper = await mountApp()

    expect(wrapper.get('h1').text()).toBe('1 Training diese Woche')
    const days = wrapper.findAll('ol[aria-label="Diese Woche"] .sr-only').map((day) => day.text())
    expect(days.slice(0, 2)).toEqual(['Mo (heute): Push', 'Di: kein Training'])
  })

  it('returns focus to the exercise that was open', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()
    await wrapper.get('#exercise-link-bench').trigger('click')
    await flushPromises()
    expect(activeId()).toBe('screen-title')

    await wrapper.get('[aria-label="Zurück zum Trainingsplan"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('home'))
    await flushPromises()
    expect(activeId()).toBe('exercise-link-bench')
  })

  it('opens the category that is next in the plan, one at a time', async () => {
    const pull = {
      id: 'pull',
      name: 'Pull',
      exercises: [{ id: 'rows', name: 'Rudern', history: [] }],
    }
    seed([pushCategory(), pull])
    wrapper = await mountApp()
    const expanded = () =>
      ['push', 'pull'].filter(
        (id) => wrapper.get(`#category-toggle-${id}`).attributes('aria-expanded') === 'true',
      )
    expect(expanded()).toEqual(['pull'])

    await wrapper.get('#category-toggle-push').trigger('click')
    expect(expanded()).toEqual(['push'])

    // The choice outlasts a look at an exercise, and an open category can be closed.
    await router.push('/uebung/bench')
    await router.push('/')
    await flushPromises()
    expect(expanded()).toEqual(['push'])
    await wrapper.get('#category-toggle-push').trigger('click')
    expect(expanded()).toEqual([])
  })

  it('starts the training with the first exercise', async () => {
    seed([pushCategory()])
    wrapper = await mountApp()
    await wrapper
      .findAll('a')
      .find((link) => link.text() === 'Training starten')
      ?.trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Bankdrücken')
  })
})
