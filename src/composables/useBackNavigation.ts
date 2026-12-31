import { useRouter } from 'vue-router'

/**
 * Leads back to the training plan. Coming from there, this is a real "back", so the browser's
 * back button never walks through exercises visited earlier; on a direct link it opens the plan.
 */
export function useBackNavigation() {
  const router = useRouter()

  return function goBack() {
    const previous: unknown = (window.history.state as { back?: unknown } | null)?.back
    if (previous === '/') router.back()
    else void router.replace({ name: 'home' })
  }
}
