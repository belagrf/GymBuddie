<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import PwaPrompt from '@/components/PwaPrompt.vue'
import RestTimerBar from '@/components/RestTimerBar.vue'
import { useOpenCategory } from '@/composables/useOpenCategory'
import { useTheme } from '@/composables/useTheme'
import { COLOR_VALUES, dayStyle } from '@/domain/colors'
import { useGymStore } from '@/stores/gymStore'

const route = useRoute()
const gymStore = useGymStore()
const openCategory = useOpenCategory()

/** The category of the exercise on screen. */
const shownCategory = computed(() =>
  typeof route.params.exerciseId === 'string'
    ? gymStore.locateExercise(route.params.exerciseId)?.category
    : undefined,
)

useTheme(() =>
  shownCategory.value ? COLOR_VALUES[shownCategory.value.color ?? 'yellow'].hex : null,
)

// App messages wait while sets are being logged; they would cover the save button.
const loggingSets = computed(() => route.name === 'exercise')
</script>

<template>
  <main
    class="flex min-h-dvh flex-col bg-page pb-[var(--timer-height)] font-sans leading-snug text-fg"
  >
    <RouterView v-slot="{ Component, route: current }">
      <component :is="Component" :key="current.path" />
    </RouterView>
  </main>
  <RestTimerBar :style="dayStyle((shownCategory ?? openCategory)?.color)" />
  <PwaPrompt :paused="loggingSets" />
</template>
