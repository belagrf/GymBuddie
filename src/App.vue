<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import PwaPrompt from '@/components/PwaPrompt.vue'
import RestTimerBar from '@/components/RestTimerBar.vue'
import { useTheme } from '@/composables/useTheme'

useTheme()

// App messages wait while sets are being logged; they would cover the save button.
const route = useRoute()
const loggingSets = computed(() => route.name === 'exercise')
</script>

<template>
  <main
    class="min-h-screen bg-page pb-[calc(var(--timer-height)+env(safe-area-inset-bottom)+2rem)] font-sans text-fg"
  >
    <RouterView v-slot="{ Component, route: current }">
      <component :is="Component" :key="current.path" />
    </RouterView>
  </main>
  <RestTimerBar />
  <PwaPrompt :paused="loggingSets" />
</template>
