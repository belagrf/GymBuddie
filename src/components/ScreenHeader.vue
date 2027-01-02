<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { useBackNavigation } from '@/composables/useBackNavigation'
import { onMounted, watch } from 'vue'

const props = defineProps<{ title: string }>()

const goBack = useBackNavigation()

function updateDocumentTitle() {
  document.title = `${props.title} – GymBuddie`
}

onMounted(updateDocumentTitle)
watch(() => props.title, updateDocumentTitle)
</script>

<template>
  <header class="screen-header z-30 border-b border-line bg-page pt-[env(safe-area-inset-top)]">
    <div class="screen flex min-h-14 flex-wrap items-center gap-x-1">
      <a
        href="#/"
        class="-ml-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-fg hover:bg-surface-hover"
        aria-label="Zurück zum Trainingsplan"
        @click.prevent="goBack"
      >
        <AppIcon name="left" class="h-6 w-6" />
      </a>
      <h1
        id="screen-title"
        class="line-clamp-2 min-w-0 flex-[1_1_7rem] py-1 font-display text-xl leading-6 font-semibold break-words hyphens-auto min-[22.5rem]:text-2xl min-[22.5rem]:leading-7"
        tabindex="-1"
      >
        {{ title }}
      </h1>
      <slot />
    </div>
  </header>
</template>

<style scoped>
/* With very large text or in landscape the header would take too much of the screen to stay. */
@media (min-height: 22em) {
  .screen-header {
    position: sticky;
    top: 0;
  }
}
</style>
