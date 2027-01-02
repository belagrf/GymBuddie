import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ProgressChart from '@/components/ProgressChart.vue'
import { progressSeries } from '@/domain/stats'
import { HISTORY, button, setToday } from '../support'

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
  vi.unstubAllGlobals()
})

/** jsdom has no PointerEvent; a plain event carrying the pointer fields is enough here. */
async function pointer(target: Element, type: string, fields: Record<string, unknown>) {
  target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), fields))
  await flushPromises()
}

describe('ProgressChart', () => {
  it('summarizes the trend, reads out points by keyboard, and offers a table', async () => {
    const series = progressSeries(HISTORY)
    wrapper = mount(ProgressChart, {
      props: { chartId: 'c', exerciseName: 'Bankdrücken', ...series },
      attachTo: document.body,
    })

    const svg = wrapper.get('svg')
    expect(svg.attributes('aria-label')).toContain(
      'von 73 kg am 06.07.2026 auf 77 kg am 10.07.2026',
    )
    await svg.trigger('focus')
    expect(wrapper.get('#c-readout').text()).toContain('10.07.2026: 77 kg aus 62,5 kg × 7')
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.get('#c-readout').text()).toContain('06.07.2026')
    await svg.trigger('keydown', { key: 'End' })
    expect(wrapper.get('#c-readout').text()).toContain('10.07.2026')
    await svg.trigger('keydown', { key: 'Home' })
    expect(wrapper.get('#c-readout').text()).toContain('06.07.2026')

    await button(wrapper, 'Als Tabelle anzeigen').trigger('click')
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
  })

  it('keeps a tapped chart point selected on touch and does not jump to the latest day', async () => {
    const series = progressSeries(HISTORY)
    wrapper = mount(ProgressChart, {
      props: { chartId: 't', exerciseName: 'Bankdrücken', ...series },
      attachTo: document.body,
    })
    const svg = wrapper.get('svg')
    vi.spyOn(svg.element, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 320,
      height: 150,
      right: 320,
      bottom: 150,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    await pointer(svg.element, 'pointerdown', { clientX: 40, pointerType: 'touch' })
    await pointer(svg.element, 'pointerleave', { pointerType: 'touch' })
    await svg.trigger('focus')
    expect(wrapper.get('#t-readout').text()).toContain('06.07.2026')

    await pointer(svg.element, 'pointerleave', { pointerType: 'mouse' })
    expect(wrapper.get('#t-readout').text()).toBe('')
  })

  it('charts repetitions with whole-number ticks', () => {
    wrapper = mount(ProgressChart, {
      props: {
        chartId: 'r',
        exerciseName: 'Klimmzüge',
        metric: 'reps',
        points: [
          { date: '2026-07-01', value: 8, weight: 0, reps: 8 },
          { date: '2026-07-05', value: 9, weight: 0, reps: 9 },
        ],
      },
    })
    const labels = wrapper.findAll('svg text').map((text) => text.text())
    expect(labels.some((label) => /[.,]5/.test(label))).toBe(false)
  })
})
