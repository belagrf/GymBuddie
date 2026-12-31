import { defineStore } from 'pinia'
import { onScopeDispose, reactive } from 'vue'

import { browserStorage } from '@/domain/storage'

export const UI_STATE_KEY = 'gymbuddie:ui:v1'

interface UiState {
  collapsedCategories: string[]
  reminderSnoozedUntil: string | null
}

function readState(): UiState {
  const state: UiState = { collapsedCategories: [], reminderSnoozedUntil: null }
  try {
    const parsed: unknown = JSON.parse(browserStorage()?.getItem(UI_STATE_KEY) ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return state
    const input = parsed as Record<string, unknown>

    if (Array.isArray(input.collapsedCategories)) {
      state.collapsedCategories = input.collapsedCategories.filter(
        (id): id is string => typeof id === 'string',
      )
    }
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

/** View state that should survive a reload: collapsed categories and the snoozed reminder. */
export const useUiStore = defineStore('ui', () => {
  const state = reactive<UiState>(readState())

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

  function isCategoryCollapsed(categoryId: string) {
    return state.collapsedCategories.includes(categoryId)
  }

  function toggleCategory(categoryId: string) {
    state.collapsedCategories = isCategoryCollapsed(categoryId)
      ? state.collapsedCategories.filter((id) => id !== categoryId)
      : [...state.collapsedCategories, categoryId]
    save()
  }

  function snoozeReminder(until: Date) {
    state.reminderSnoozedUntil = until.toISOString()
    save()
  }

  /** Drops entries for categories that no longer exist. */
  function prune(categoryIds: Set<string>) {
    const collapsed = state.collapsedCategories.filter((id) => categoryIds.has(id))
    if (collapsed.length === state.collapsedCategories.length) return
    state.collapsedCategories = collapsed
    save()
  }

  return {
    state,
    isCategoryCollapsed,
    toggleCategory,
    snoozeReminder,
    prune,
  }
})
