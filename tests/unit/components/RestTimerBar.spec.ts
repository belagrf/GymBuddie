import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import RestTimerBar from '@/components/RestTimerBar.vue'
import { useRestTimerStore } from '@/stores/restTimerStore'
import { activeId, button, mountApp, pushCategory, seed, setToday } from '../support'

let wrapper: VueWrapper | undefined

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  setToday()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('RestTimerBar', () => {
  it('shows the countdown with adjust and stop controls, then a finished notice', async () => {
    vi.useFakeTimers()
    wrapper = mount(RestTimerBar)
    const timer = useRestTimerStore()
    timer.start(60)
    await flushPromises()

    expect(wrapper.get('[role="timer"]').text()).toBe('1:00')
    expect(wrapper.text()).toContain('Pause läuft: 1 Min.')
    await wrapper.get('[aria-label="Pause um 30 Sekunden verlängern"]').trigger('click')
    expect(wrapper.get('[role="timer"]').text()).toBe('1:30')

    await vi.advanceTimersByTimeAsync(90_000)
    expect(wrapper.text()).toContain('Pause vorbei, nächster Satz!')
    await button(wrapper, 'Schließen').trigger('click')
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('announces the end of a rest and returns focus to the logger after "Stopp"', async () => {
    vi.useFakeTimers()
    seed([pushCategory()])
    wrapper = await mountApp('/uebung/bench')
    await wrapper.get('form[aria-label="Satz eintragen"]').trigger('submit')
    await flushPromises()

    const stop = button(wrapper, 'Stopp')
    ;(stop.element as HTMLButtonElement).focus()
    await stop.trigger('click')
    await flushPromises()
    expect(activeId()).toBe('save-set')

    useRestTimerStore().start(5)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(wrapper.get('main + div [aria-live="polite"]').text()).toBe(
      'Pause vorbei, nächster Satz!',
    )
  })

  it('reserves its height for the rest of the page while visible', async () => {
    const height = () => document.documentElement.style.getPropertyValue('--timer-height')
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(72)
    wrapper = mount(RestTimerBar)
    useRestTimerStore().start(60)
    await flushPromises()
    expect(height()).toBe('72px')

    useRestTimerStore().stop()
    await flushPromises()
    expect(height()).toBe('0px')
  })
})
