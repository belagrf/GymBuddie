<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { focusById } from '@/composables/focus'
import { useSetForm } from '@/composables/useSetForm'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { formatDuration, formatSet, formatWeight } from '@/domain/format'
import { MAX_REPS, MAX_WEIGHT_KG, type Exercise, type SetEntry } from '@/domain/gymData'
import { suggestNextSet, type SetValues } from '@/domain/nextSet'
import { parseRepsInput, parseWeightInput } from '@/domain/setInput'
import {
  estimatedOneRepMax,
  recordStats,
  recordsForNewSet,
  roundEstimate,
  type RecordKind,
} from '@/domain/stats'
import { useGymStore } from '@/stores/gymStore'
import { useRestTimerStore } from '@/stores/restTimerStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { computed, ref, watch } from 'vue'

// The fields stay filled after saving, so a second tap this soon is a double tap, not a new set.
const DOUBLE_SUBMIT_WINDOW_MS = 1_000

const props = defineProps<{
  exercise: Exercise
  /** Today's sets and the sets of the last training day, both in workout order. */
  todaySets: SetEntry[]
  previousSets: SetEntry[]
}>()

const emit = defineEmits<{ saved: [] }>()

const gymStore = useGymStore()
const settingsStore = useSettingsStore()
const restTimer = useRestTimerStore()

const { values, errors, fill, validate } = useSetForm({ weight: 'set-weight', reps: 'set-reps' })
const { message: spokenValue, show: speakValue } = useTransientMessage(2_000)

const setNumber = computed(() => props.todaySets.length + 1)
const suggestion = computed(() => suggestNextSet(props.todaySets, props.previousSets))
const restSeconds = computed(() => props.exercise.restSeconds ?? settingsStore.settings.restSeconds)

const lastSaved = ref<{ id: string; text: string; record: string } | null>(null)
const undone = ref(false)
let edited = false
let lastSavedAt = 0

// Keep the next set filled in until the user changes something themselves.
watch(
  suggestion,
  (next) => {
    if (next && !edited) fill(next)
  },
  { immediate: true },
)

const hint = computed(() => {
  if (undone.value) return 'Satz wieder entfernt.'
  if (!suggestion.value) return 'Trag deinen ersten Satz ein.'
  return props.previousSets.length > 0
    ? 'Vorschlag nach deinem letzten Training'
    : 'Vorschlag nach deinem letzten Satz'
})

function markEdited(field: 'weight' | 'reps') {
  edited = true
  errors[field] = ''
}

function stepWeight(direction: 1 | -1) {
  const step = settingsStore.settings.weightStep
  const current = parseWeightInput(values.weight) ?? 0
  const next = Math.round((current + direction * step) * 1_000) / 1_000
  values.weight = String(Math.min(MAX_WEIGHT_KG, Math.max(0, next))).replace('.', ',')
  markEdited('weight')
  speakValue(`${values.weight} kg`)
}

function stepReps(direction: 1 | -1) {
  const current = parseRepsInput(values.reps) ?? 0
  values.reps = String(Math.min(MAX_REPS, Math.max(1, current + direction)))
  markEdited('reps')
  speakValue(`${values.reps} Wiederholungen`)
}

function describeRecord(set: SetValues, kinds: RecordKind[]) {
  if (kinds.includes('reps')) return `Neuer Rekord: ${set.reps} Wiederholungen`
  if (kinds.includes('weight')) return `Neuer Rekord: ${formatSet(set)}`
  const estimate = formatWeight(roundEstimate(estimatedOneRepMax(set.weight, set.reps)))
  return `Neuer Rekord: Maximum ca. ${estimate} kg`
}

function save() {
  if (!edited && Date.now() - lastSavedAt < DOUBLE_SUBMIT_WINDOW_MS) return
  const set = validate()
  if (!set) return

  // Records compare against every earlier set, so check before the new one exists.
  const kinds = recordsForNewSet(recordStats(props.exercise.history).records, set)
  const text = `Satz ${setNumber.value} gespeichert: ${formatSet(set)}`
  const result = gymStore.logSet(props.exercise.id, set)
  if (!result.ok) {
    errors.form = `Der Satz wurde nicht gespeichert. ${result.error}`
    return
  }

  edited = false
  lastSavedAt = Date.now()
  undone.value = false
  lastSaved.value = {
    id: result.id ?? '',
    text,
    record: kinds.length > 0 ? describeRecord(set, kinds) : '',
  }
  if (settingsStore.settings.restAutoStart) startRest()
  // Moving on from a text field also closes the on-screen keyboard.
  void focusById('save-set')
  emit('saved')
}

function undo() {
  if (!lastSaved.value) return
  const result = gymStore.deleteSet(props.exercise.id, lastSaved.value.id)
  if (!result.ok) {
    errors.form = `Der Satz wurde nicht entfernt. ${result.error}`
    return
  }
  lastSaved.value = null
  lastSavedAt = 0
  undone.value = true
  // The rest belonged to the set that never happened.
  if (settingsStore.settings.restAutoStart) restTimer.stop()
  void focusById('save-set')
}

function startRest() {
  restTimer.start(restSeconds.value)
}

// The saved set can also be deleted in the table; then there is nothing left to undo.
watch(
  () => props.todaySets.some((set) => set.id === lastSaved.value?.id),
  (exists) => {
    if (!exists) lastSaved.value = null
  },
)

const numberClass =
  'mt-1 block w-full min-w-0 rounded-t-md border-b-2 border-line-strong bg-transparent pb-1 text-center font-display leading-none font-semibold tabular-nums aria-invalid:border-danger-fg'

function numberSize(value: string) {
  return value.length > 5 ? 'text-4xl h-16' : 'text-6xl h-16'
}
</script>

<template>
  <form class="on-rubber" novalidate aria-label="Satz eintragen" @submit.prevent="save">
    <div class="screen pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-5">
      <!-- A record is the one loud moment in the app: a strip in the yellow of a 15 kg plate. -->
      <div
        class="mb-2 flex min-h-12 flex-wrap items-center gap-x-2"
        :class="{ 'record-strip': lastSaved?.record }"
      >
        <div class="min-w-0 flex-[1_1_10rem] font-semibold" aria-live="polite">
          <p v-if="lastSaved?.record" class="flex items-center gap-2">
            <AppIcon name="trophy" />
            <span class="min-w-0">{{ lastSaved.record }}</span>
          </p>
          <p v-else-if="lastSaved" class="flex items-center gap-2 text-success-fg">
            <AppIcon name="check" />
            <span class="min-w-0">{{ lastSaved.text }}</span>
          </p>
          <p v-else class="font-normal text-fg-subtle">{{ hint }}</p>
        </div>
        <button
          v-if="lastSaved"
          type="button"
          class="btn -mr-2 shrink-0 px-2"
          :class="{ 'btn-quiet': !lastSaved.record }"
          @click="undo"
        >
          Rückgängig
        </button>
      </div>

      <!-- Side by side on every phone, below each other once large text needs the room. -->
      <div class="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-4">
        <div class="min-w-0">
          <label for="set-weight" class="block text-center text-fg-muted">Gewicht (kg)</label>
          <input
            id="set-weight"
            v-model="values.weight"
            type="text"
            inputmode="decimal"
            enterkeyhint="next"
            autocomplete="off"
            placeholder="–"
            :class="[numberClass, numberSize(values.weight)]"
            :aria-invalid="Boolean(errors.weight)"
            :aria-describedby="errors.weight ? 'set-weight-error' : undefined"
            @focus="($event.target as HTMLInputElement).select()"
            @input="markEdited('weight')"
            @keydown.enter.prevent="focusById('set-reps')"
          />
          <div class="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="btn btn-secondary min-h-13 px-0"
              :aria-label="`Gewicht um ${formatWeight(settingsStore.settings.weightStep)} kg verringern`"
              @click="stepWeight(-1)"
            >
              <AppIcon name="minus" class="h-6 w-6" />
            </button>
            <button
              type="button"
              class="btn btn-secondary min-h-13 px-0"
              :aria-label="`Gewicht um ${formatWeight(settingsStore.settings.weightStep)} kg erhöhen`"
              @click="stepWeight(1)"
            >
              <AppIcon name="plus" class="h-6 w-6" />
            </button>
          </div>
        </div>

        <div class="min-w-0">
          <label for="set-reps" class="block text-center text-fg-muted">Wiederholungen</label>
          <input
            id="set-reps"
            v-model="values.reps"
            type="text"
            inputmode="numeric"
            enterkeyhint="done"
            autocomplete="off"
            placeholder="–"
            :class="[numberClass, numberSize(values.reps)]"
            :aria-invalid="Boolean(errors.reps)"
            :aria-describedby="errors.reps ? 'set-reps-error' : undefined"
            @focus="($event.target as HTMLInputElement).select()"
            @input="markEdited('reps')"
          />
          <div class="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="btn btn-secondary min-h-13 px-0"
              aria-label="Eine Wiederholung weniger"
              @click="stepReps(-1)"
            >
              <AppIcon name="minus" class="h-6 w-6" />
            </button>
            <button
              type="button"
              class="btn btn-secondary min-h-13 px-0"
              aria-label="Eine Wiederholung mehr"
              @click="stepReps(1)"
            >
              <AppIcon name="plus" class="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">{{ spokenValue }}</p>

      <p v-if="errors.weight" id="set-weight-error" class="field-error">{{ errors.weight }}</p>
      <p v-if="errors.reps" id="set-reps-error" class="field-error">{{ errors.reps }}</p>
      <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          id="save-set"
          type="submit"
          class="btn btn-primary min-h-14 flex-[1_1_10rem] text-lg"
        >
          Satz {{ setNumber }} speichern
        </button>
        <button
          type="button"
          class="btn btn-secondary min-h-14 shrink-0 px-3 tabular-nums"
          :aria-label="`Pause starten, ${formatDuration(restSeconds)} Minuten`"
          @click="startRest"
        >
          <AppIcon name="clock" />
          {{ formatDuration(restSeconds) }}
        </button>
      </div>
    </div>
  </form>
</template>
