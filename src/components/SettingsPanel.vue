<script setup lang="ts">
import { formatDuration, formatWeight } from '@/domain/format'
import {
  REST_DURATIONS,
  WEIGHT_STEPS,
  useSettingsStore,
  type Settings,
  type ThemePreference,
} from '@/stores/settingsStore'

const settingsStore = useSettingsStore()

const themes: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Wie das Gerät' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' },
]

const restSwitches: {
  key: keyof Pick<Settings, 'restAutoStart' | 'restAlert' | 'keepAwake'>
  label: string
}[] = [
  { key: 'restAutoStart', label: 'Nach jedem Satz automatisch starten' },
  { key: 'restAlert', label: 'Am Ende Ton und Vibration' },
  { key: 'keepAwake', label: 'Bildschirm während der Pause anlassen' },
]
</script>

<template>
  <section aria-labelledby="training-settings-heading">
    <h2 id="training-settings-heading" class="display text-2xl">Training</h2>
    <p class="mt-1 text-fg-subtle">
      Gilt nur auf diesem Gerät und ist nicht Teil von Backups. Eine eigene Pausendauer stellst du
      auf der Seite einer Übung über den Stift ein.
    </p>

    <fieldset class="mt-7 min-w-0">
      <legend class="text-lg font-bold">Pause zwischen den Sätzen</legend>
      <div class="choices mt-2">
        <label v-for="seconds in REST_DURATIONS" :key="seconds" class="choice">
          <input
            type="radio"
            name="rest-duration"
            class="sr-only"
            :value="seconds"
            :checked="settingsStore.settings.restSeconds === seconds"
            @change="settingsStore.update({ restSeconds: seconds })"
          />
          {{ formatDuration(seconds) }}
        </label>
      </div>
      <label
        v-for="{ key, label } in restSwitches"
        :key="key"
        class="flex min-h-14 cursor-pointer first-of-type:mt-3 items-center justify-between gap-4 font-semibold"
      >
        <span class="min-w-0">{{ label }}</span>
        <input
          type="checkbox"
          role="switch"
          class="switch"
          :checked="settingsStore.settings[key]"
          @change="settingsStore.update({ [key]: ($event.target as HTMLInputElement).checked })"
        />
      </label>
    </fieldset>

    <fieldset class="mt-7 min-w-0">
      <legend class="text-lg font-bold">Schritt der Gewichtstasten</legend>
      <div class="choices mt-2">
        <label v-for="step in WEIGHT_STEPS" :key="step" class="choice">
          <input
            type="radio"
            name="weight-step"
            class="sr-only"
            :value="step"
            :checked="settingsStore.settings.weightStep === step"
            @change="settingsStore.update({ weightStep: step })"
          />
          {{ formatWeight(step) }} kg
        </label>
      </div>
    </fieldset>

    <fieldset class="mt-7 min-w-0">
      <legend class="text-lg font-bold">Darstellung</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="theme in themes" :key="theme.value" class="choice">
          <input
            type="radio"
            name="theme"
            class="sr-only"
            :value="theme.value"
            :checked="settingsStore.settings.theme === theme.value"
            @change="settingsStore.update({ theme: theme.value })"
          />
          {{ theme.label }}
        </label>
      </div>
    </fieldset>
  </section>
</template>

<style scoped>
/* One even row on a phone, without a last option left over in a line of its own. */
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(3.75rem, 1fr));
  gap: 0.375rem;
}

.choices .choice {
  justify-content: center;
  padding-inline: 0.25rem;
  white-space: nowrap;
}
</style>
