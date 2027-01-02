import { onMounted, watch } from 'vue'

/** Names the current screen in the tab and for screen readers. */
export function useDocumentTitle(title: () => string) {
  const update = () => {
    document.title = title() ? `${title()} – GymBuddie` : 'GymBuddie'
  }
  onMounted(update)
  watch(title, update)
}
