import { defineStore } from 'pinia'
import { onScopeDispose, reactive, ref } from 'vue'

import { browserStorage } from '@/domain/storage'

export const UI_STATE_KEY = 'gymbuddie:ui:v1'

interface UiState {
  reminderSnoozedUntil: string | null
}

function readState(): UiState {
  const state: UiState = { reminderSnoozedUntil: null }
  try {
    const parsed: unknown = JSON.parse(browserStorage()?.getItem(UI_STATE_KEY) ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return state
    const input = parsed as Record<string, unknown>

    if (
      typeof input.reminderSnoozedUntil === 'string' &&
      !Number.isNaN(Date.parse(input.reminderSnoozedUntil))
    ) {
      state.reminderSnoozedUntil = input.reminderSnoozedUntil
    }
  } catch {
    // Start with defaults; UI state is a convenience only.
  }
  return state
}

/** View state: the snoozed reminder, which survives a reload, and the open category. */
export const useUiStore = defineStore('ui', () => {
  const state = reactive<UiState>(readState())

  /**
   * The category the user opened on the home screen, `null` after closing it. Until they choose,
   * it is `undefined` and the plan decides (see currentCategory). Only for this visit: the next
   * training should open on its own day again.
   */
  const openCategoryId = ref<string | null>()

  function reload() {
    Object.assign(state, readState())
  }

  // Another tab changed the view state: adopt it, so a stale tab never writes old state back.
  if (typeof window !== 'undefined') {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === UI_STATE_KEY || event.key === null) reload()
    }
    window.addEventListener('storage', handleStorage)
    onScopeDispose(() => window.removeEventListener('storage', handleStorage))
  }

  function save() {
    try {
      browserStorage()?.setItem(UI_STATE_KEY, JSON.stringify(state))
    } catch {
      // Not critical; the view simply resets on the next load.
    }
  }

  function snoozeReminder(until: Date) {
    state.reminderSnoozedUntil = until.toISOString()
    save()
  }

  return { state, openCategoryId, snoozeReminder }
})
