<script setup lang="ts">
import BackLink from '@/components/BackLink.vue'
import { useDocumentTitle } from '@/composables/useDocumentTitle'

const props = defineProps<{ title: string }>()

useDocumentTitle(() => props.title)
</script>

<template>
  <header class="screen max-w-2xl pt-[env(safe-area-inset-top)]">
    <div class="flex min-h-14 items-center">
      <BackLink />
    </div>
    <h1
      id="screen-title"
      class="display pb-3 text-[2.125rem] break-words hyphens-auto"
      tabindex="-1"
    >
      {{ title }}
    </h1>
  </header>
</template>
