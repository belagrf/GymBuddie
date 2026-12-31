<script setup lang="ts">
import DataManagement from '@/components/DataManagement.vue'
import ScreenHeader from '@/components/ScreenHeader.vue'
import SettingsPanel from '@/components/SettingsPanel.vue'
import StorageNotice from '@/components/StorageNotice.vue'
</script>

<template>
  <ScreenHeader title="Einstellungen" />
  <div class="screen pt-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12">
    <StorageNotice class="lg:col-span-2" />
    <SettingsPanel />
    <DataManagement class="mt-10 lg:mt-0" />
  </div>
</template>
