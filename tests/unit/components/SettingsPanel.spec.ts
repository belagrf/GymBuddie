import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import SettingsPanel from '@/components/SettingsPanel.vue'
import { useTheme } from '@/composables/useTheme'
import { useSettingsStore } from '@/stores/settingsStore'
import { defineComponent, h } from 'vue'
import { setToday } from '../support'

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
  document.documentElement.classList.remove('dark')
})

describe('SettingsPanel', () => {
  it('switches the theme immediately and follows the system by default', async () => {
    const listeners: (() => void)[] = []
    let systemDark = true
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return systemDark
      },
      addEventListener: (_: string, listener: () => void) => listeners.push(listener),
      removeEventListener: vi.fn(),
    }))
    const Host = defineComponent({
      setup() {
        useTheme()
        return () => h(SettingsPanel)
      },
    })
    wrapper = mount(Host)
    await flushPromises()
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    systemDark = false
    listeners.forEach((listener) => listener())
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await wrapper.get('input[value="dark"]').setValue(true)
    expect(useSettingsStore().settings.theme).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    await wrapper.get('input[value="120"]').setValue(true)
    expect(useSettingsStore().settings.restSeconds).toBe(120)
  })

  it('saves every training preference', async () => {
    wrapper = mount(SettingsPanel)
    const { settings } = useSettingsStore()

    await wrapper.get('input[name="weight-step"][value="1.25"]').setValue(true)
    expect(settings.weightStep).toBe(1.25)
    for (const [label, key] of [
      ['Nach jedem Satz automatisch starten', 'restAutoStart'],
      ['Am Ende Ton und Vibration', 'restAlert'],
      ['Bildschirm während der Pause anlassen', 'keepAwake'],
    ] as const) {
      const option = wrapper.findAll('label').find((candidate) => candidate.text() === label)
      const before = settings[key]
      await option?.get('input').setValue(!before)
      expect(useSettingsStore().settings[key]).toBe(!before)
    }
  })
})
