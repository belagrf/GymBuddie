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

const optionClass =
  'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 tabular-nums has-[:checked]:border-accent-fg has-[:checked]:bg-accent-tint has-[:checked]:font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus'
</script>

<template>
  <section aria-labelledby="training-settings-heading">
    <h2 id="training-settings-heading" class="font-display text-2xl font-semibold">Training</h2>
    <p class="text-fg-subtle">
      Gilt nur auf diesem Gerät und ist nicht Teil von Backups. Eine eigene Pausendauer stellst du
      bei der Übung unter „Bearbeiten“ ein.
    </p>

    <fieldset class="mt-5 min-w-0">
      <legend class="font-semibold">Pause zwischen den Sätzen</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="seconds in REST_DURATIONS" :key="seconds" :class="optionClass">
          <input
            type="radio"
            name="rest-duration"
            class="accent-accent"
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
        class="flex min-h-11 cursor-pointer items-center gap-3 first-of-type:mt-2"
      >
        <input
          type="checkbox"
          class="h-5 w-5 shrink-0 accent-accent"
          :checked="settingsStore.settings[key]"
          @change="settingsStore.update({ [key]: ($event.target as HTMLInputElement).checked })"
        />
        {{ label }}
      </label>
    </fieldset>

    <fieldset class="mt-5 min-w-0">
      <legend class="font-semibold">Schritt der Gewichtstasten</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="step in WEIGHT_STEPS" :key="step" :class="optionClass">
          <input
            type="radio"
            name="weight-step"
            class="accent-accent"
            :value="step"
            :checked="settingsStore.settings.weightStep === step"
            @change="settingsStore.update({ weightStep: step })"
          />
          {{ formatWeight(step) }} kg
        </label>
      </div>
    </fieldset>

    <fieldset class="mt-5 min-w-0">
      <legend class="font-semibold">Darstellung</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="theme in themes" :key="theme.value" :class="optionClass">
          <input
            type="radio"
            name="theme"
            class="accent-accent"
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
