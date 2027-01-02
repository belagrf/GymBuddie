import { nextTick } from 'vue'
import { START_LOCATION, type Router } from 'vue-router'

/**
 * Lets a day's color grow from the home screen into the exercise and back (see `view-transition`
 * in main.css). Browsers without view transitions simply switch.
 */
export function animateScreens(router: Router) {
  router.beforeResolve((to, from) => {
    if (from === START_LOCATION || to.path === from.path) return
    if (typeof document.startViewTransition !== 'function') return
    if (document.visibilityState !== 'visible') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    return new Promise<void>((proceed) => {
      const transition = document.startViewTransition(async () => {
        // Continues the navigation, then waits until it has rendered the new screen.
        const rendered = new Promise<void>((resolve) => {
          const stop = router.afterEach(() => {
            stop()
            void nextTick(resolve)
          })
        })
        proceed()
        await rendered
      })
      // Skipped when the next navigation starts before this one has finished.
      transition.ready.catch(() => undefined)
      transition.finished.catch(() => undefined)
    })
  })
}
