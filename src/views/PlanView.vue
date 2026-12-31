<script setup lang="ts">
import PlanEditor from '@/components/PlanEditor.vue'
import ScreenHeader from '@/components/ScreenHeader.vue'
import StorageNotice from '@/components/StorageNotice.vue'
</script>

<template>
  <ScreenHeader title="Plan bearbeiten" />
  <div class="screen pt-4">
    <StorageNotice />
    <PlanEditor />
  </div>
</template>
