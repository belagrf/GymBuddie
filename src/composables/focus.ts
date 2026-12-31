import { nextTick } from 'vue'

async function focusFirst(ids: string[], options?: FocusOptions) {
  await nextTick()
  for (const id of ids) {
    const element = document.getElementById(id)
    element?.focus(options)
    // Elements in a collapsed section exist but refuse focus.
    if (element && document.activeElement === element) return
  }
}

/**
 * Moves keyboard focus to the first of the given elements that can take it once the DOM has
 * updated. Used whenever a v-if swaps out the control that had focus, so focus never falls
 * back to <body>.
 */
export function focusById(...ids: string[]) {
  return focusFirst(ids)
}

/** Like focusById(), but keeps the scroll position. */
export function focusScreen(...ids: string[]) {
  return focusFirst(ids, { preventScroll: true })
}
