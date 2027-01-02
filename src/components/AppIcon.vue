<script setup lang="ts">
import { ICON_PATHS, type IconName } from '@/components/icons'

defineProps<{ name: IconName }>()
</script>

<template>
  <svg
    aria-hidden="true"
    class="h-5 w-5 shrink-0"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="ICON_PATHS[name]" />
  </svg>
</template>
