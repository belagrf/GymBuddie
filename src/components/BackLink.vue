<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { useBackNavigation } from '@/composables/useBackNavigation'

const goBack = useBackNavigation()
</script>

<template>
  <a
    href="#/"
    class="-ml-3 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-fg hover:bg-surface-hover"
    aria-label="Zurück zum Trainingsplan"
    @click.prevent="goBack"
  >
    <AppIcon name="left" class="size-6" />
  </a>
</template>
