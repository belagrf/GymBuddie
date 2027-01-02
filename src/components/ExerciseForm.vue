<script setup lang="ts">
import { focusById } from '@/composables/focus'
import { BAR_WEIGHTS, barFor } from '@/domain/barbell'
import { formatDuration } from '@/domain/format'
import { MAX_NAME_LENGTH, normalizeVideoUrl, type Category, type Exercise } from '@/domain/gymData'
import { REST_DURATIONS, useSettingsStore } from '@/stores/settingsStore'
import { computed, reactive } from 'vue'

export interface ExerciseFormValues {
  name: string
  videoUrl: string
  /** `null` uses the general rest duration. */
  restSeconds: number | null
  /** Weight of the barbell, 0 for none. Only set for an existing exercise. */
  barKg?: number
  categoryId: string
}

const props = defineProps<{
  /** Keeps the field IDs unique when several forms are on the page. */
  formId: string
  title: string
  submitLabel: string
  cancelLabel: string
  categoryId: string
  /** The exercise to change; without it the form creates a new one. */
  exercise?: Exercise
  /** Categories the exercise can move to. */
  categories?: Category[]
  /** The second button saves a typed name before it closes, so "Fertig" never loses one. */
  savesOnClose?: boolean
  /** Why the last attempt to save failed. */
  error: string
}>()

const emit = defineEmits<{
  submit: [values: ExerciseFormValues, finished: boolean]
  cancel: []
}>()

const settingsStore = useSettingsStore()
const nameId = `${props.formId}-name`
const urlId = `${props.formId}-url`

const values = reactive<ExerciseFormValues>({
  name: props.exercise?.name ?? '',
  videoUrl: props.exercise?.videoUrl ?? '',
  restSeconds: props.exercise?.restSeconds ?? null,
  ...(props.exercise ? { barKg: barFor(props.exercise) } : {}),
  categoryId: props.categoryId,
})
const errors = reactive({ name: '', videoUrl: '' })

/** The usual choices, plus a different value from an imported backup. */
const restOptions = computed(() =>
  [
    ...new Set<number>([...REST_DURATIONS, ...(values.restSeconds ? [values.restSeconds] : [])]),
  ].sort((a, b) => a - b),
)

void focusById(nameId)

function close() {
  if (props.savesOnClose && values.name.trim()) submit(true)
  else emit('cancel')
}

function submit(finished: boolean) {
  errors.name = values.name.trim() ? '' : 'Gib einen Namen für die Übung ein.'
  errors.videoUrl =
    normalizeVideoUrl(values.videoUrl) === null
      ? 'Der Link muss eine gültige Webadresse sein, z. B. youtube.com/watch?v=…'
      : ''
  if (errors.name || errors.videoUrl) {
    void focusById(errors.name ? nameId : urlId)
    return
  }
  emit('submit', { ...values, name: values.name.trim() }, finished)
}
</script>

<template>
  <form
    class="panel"
    novalidate
    :aria-labelledby="`${formId}-title`"
    @submit.prevent="submit(false)"
    @keydown.esc="emit('cancel')"
  >
    <!-- New exercises are added inside a category section, existing ones changed on their screen. -->
    <component
      :is="exercise ? 'h2' : 'h3'"
      :id="`${formId}-title`"
      class="display text-2xl break-words hyphens-auto"
    >
      {{ title }}
    </component>
    <div class="mt-4 space-y-4">
      <div>
        <label :for="nameId" class="field-label">Name der Übung</label>
        <input
          :id="nameId"
          v-model="values.name"
          type="text"
          autocomplete="off"
          :maxlength="MAX_NAME_LENGTH"
          class="field"
          :aria-invalid="Boolean(errors.name)"
          :aria-describedby="errors.name ? `${nameId}-error` : undefined"
        />
        <p v-if="errors.name" :id="`${nameId}-error`" class="field-error">{{ errors.name }}</p>
      </div>
      <div>
        <label :for="urlId" class="field-label">
          Link zur Anleitung <span class="font-normal text-fg-subtle">(optional)</span>
        </label>
        <input
          :id="urlId"
          v-model="values.videoUrl"
          type="url"
          inputmode="url"
          autocomplete="off"
          maxlength="2048"
          class="field"
          :aria-invalid="Boolean(errors.videoUrl)"
          :aria-describedby="errors.videoUrl ? `${urlId}-error` : undefined"
        />
        <p v-if="errors.videoUrl" :id="`${urlId}-error`" class="field-error">
          {{ errors.videoUrl }}
        </p>
      </div>
      <template v-if="exercise">
        <div>
          <label :for="`${formId}-rest`" class="field-label">Pause zwischen den Sätzen</label>
          <select :id="`${formId}-rest`" v-model="values.restSeconds" class="field">
            <option :value="null">
              Wie in den Einstellungen ({{ formatDuration(settingsStore.settings.restSeconds) }})
            </option>
            <option v-for="seconds in restOptions" :key="seconds" :value="seconds">
              {{ formatDuration(seconds) }} Minuten
            </option>
          </select>
        </div>
        <div>
          <label :for="`${formId}-bar`" class="field-label">Langhantel</label>
          <select
            :id="`${formId}-bar`"
            v-model="values.barKg"
            class="field"
            :aria-describedby="`${formId}-bar-hint`"
          >
            <option :value="0">Keine</option>
            <option v-for="weight in BAR_WEIGHTS" :key="weight" :value="weight">
              Stange mit {{ weight }} kg
            </option>
          </select>
          <p :id="`${formId}-bar-hint`" class="mt-1.5 text-fg-subtle">
            Zeigt dir, welche Scheiben auf die Stange kommen.
          </p>
        </div>
        <div v-if="categories && categories.length > 1">
          <label :for="`${formId}-category`" class="field-label">Kategorie</label>
          <select :id="`${formId}-category`" v-model="values.categoryId" class="field">
            <option v-for="category in categories" :key="category.id" :value="category.id">
              {{ category.name }}
            </option>
          </select>
        </div>
      </template>
    </div>
    <p v-if="error" class="field-error mt-3" role="alert">{{ error }}</p>
    <div class="mt-5 flex flex-wrap gap-2">
      <button type="submit" class="btn btn-primary">{{ submitLabel }}</button>
      <button type="button" class="btn btn-secondary" @click="close">
        {{ cancelLabel }}
      </button>
    </div>
    <slot />
  </form>
</template>
