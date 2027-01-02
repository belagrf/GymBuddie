<script setup lang="ts">
import PlanEditor from '@/components/PlanEditor.vue'
import ScreenHeader from '@/components/ScreenHeader.vue'
import StorageNotice from '@/components/StorageNotice.vue'
</script>

<template>
  <ScreenHeader title="Plan bearbeiten" />
  <div class="screen max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2rem)]">
    <StorageNotice />
    <PlanEditor />
  </div>
</template>
