import { computed } from 'vue'

import { currentCategory } from '@/domain/overview'
import { useGymStore } from '@/stores/gymStore'
import { useUiStore } from '@/stores/uiStore'
import { useToday } from './useToday'

/** The category that is open on the home screen: the user's choice, or what is up today. */
export function useOpenCategory() {
  const gymStore = useGymStore()
  const uiStore = useUiStore()
  const today = useToday()

  return computed(() => {
    const chosen = uiStore.openCategoryId
    if (chosen === null) return undefined
    return (
      gymStore.categories.find(({ id }) => id === chosen) ??
      currentCategory(gymStore.categories, today.value)
    )
  })
}
