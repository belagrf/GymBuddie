<script setup lang="ts">
import DataManagement from '@/components/DataManagement.vue'
import ScreenHeader from '@/components/ScreenHeader.vue'
import SettingsPanel from '@/components/SettingsPanel.vue'
import StorageNotice from '@/components/StorageNotice.vue'
</script>

<template>
  <ScreenHeader title="Einstellungen" />
  <div class="screen max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2rem)]">
    <StorageNotice />
    <SettingsPanel />
    <DataManagement class="mt-12" />
  </div>
</template>
