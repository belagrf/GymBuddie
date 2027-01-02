import { onBeforeUnmount, onMounted, watch } from 'vue'

import { useSettingsStore } from '@/stores/settingsStore'

const DARK_QUERY = '(prefers-color-scheme: dark)'

/**
 * Applies the theme preference (System/Hell/Dunkel) to <html> and follows system changes.
 * `headColor` is the color at the top of the screen when it is not the page color.
 */
export function useTheme(headColor: () => string | null = () => null) {
  const settingsStore = useSettingsStore()
  let media: MediaQueryList | null = null

  function apply() {
    const preference = settingsStore.settings.theme
    const systemDark = media?.matches ?? false
    const dark = preference === 'dark' || (preference === 'system' && systemDark)
    document.documentElement.classList.toggle('dark', dark)
    // The browser and status bar continue the top of the screen.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', headColor() ?? (dark ? '#000000' : '#ffffff'))
  }

  onMounted(() => {
    media = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null
    media?.addEventListener('change', apply)
    apply()
  })

  onBeforeUnmount(() => media?.removeEventListener('change', apply))

  watch([() => settingsStore.settings.theme, headColor], apply)
}
