import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import router from '@/router'
import { useGymStore } from '@/stores/gymStore'
import {
  activeId,
  button,
  failDataWrites,
  mountApp,
  pushCategory,
  seed,
  setToday,
} from '../support'

let wrapper: VueWrapper

beforeEach(async () => {
  localStorage.clear()
  setToday()
  seed([pushCategory(), { id: 'pull', name: 'Pull', exercises: [] }])
  wrapper = await mountApp('/plan')
})

afterEach(async () => {
  wrapper.unmount()
  vi.useRealTimers()
  await router.push('/')
})

const categoryIds = () => useGymStore().categories.map((category) => category.id)

describe('PlanView', () => {
  it('moves entries, keeps focus on them and ignores moves past the edge', async () => {
    await wrapper.get('[aria-label="Kategorie Push nach oben"]').trigger('click')
    expect(categoryIds()).toEqual(['push', 'pull'])

    await wrapper.get('[aria-label="Kategorie Pull nach oben"]').trigger('click')
    await flushPromises()
    expect(categoryIds()).toEqual(['pull', 'push'])
    expect(activeId()).toBe('move-category-up-pull')
    expect(wrapper.get('#move-category-up-pull').attributes('aria-disabled')).toBe('true')
    expect(wrapper.text()).toContain('Pull: Position 1 von 2.')

    await wrapper.get('[aria-label="Übung Dips nach oben"]').trigger('click')
    await flushPromises()
    expect(useGymStore().categories[1]?.exercises.map(({ id }) => id)).toEqual(['dips', 'bench'])
    expect(activeId()).toBe('move-exercise-up-dips')
  })

  it('changes name and color of a category', async () => {
    await wrapper.get('#edit-category-push').trigger('click')
    await flushPromises()
    expect(activeId()).toBe('edit-category-input-push')

    await wrapper.get('#edit-category-input-push').setValue('Oberkörper')
    await wrapper.get('input[type="radio"][value="green"]').setValue()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(useGymStore().categories[0]).toMatchObject({ name: 'Oberkörper', color: 'green' })
    expect(activeId()).toBe('edit-category-push')
  })

  it('deletes a category only after confirmation', async () => {
    await wrapper.get('#delete-category-push').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('„Push“ mit 2 Übungen und allen Sätzen löschen?')
    expect(activeId()).toBe('delete-category-cancel-push')

    await button(wrapper, 'Behalten').trigger('click')
    await flushPromises()
    expect(activeId()).toBe('delete-category-push')
    expect(categoryIds()).toEqual(['push', 'pull'])

    await wrapper.get('#delete-category-push').trigger('click')
    await button(wrapper, 'Endgültig löschen').trigger('click')
    await flushPromises()
    expect(categoryIds()).toEqual(['pull'])
    expect(activeId()).toBe('edit-category-pull')
  })

  it('shows why a change was not saved', async () => {
    failDataWrites()
    await wrapper.get('[aria-label="Kategorie Pull nach oben"]').trigger('click')
    expect(categoryIds()).toEqual(['push', 'pull'])
    expect(wrapper.get('.field-error[role="alert"]').text()).toContain('voll')
  })
})
