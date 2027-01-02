<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import BarbellPlates from '@/components/BarbellPlates.vue'
import SetFields from '@/components/SetFields.vue'
import { focusById } from '@/composables/focus'
import { useSetForm } from '@/composables/useSetForm'
import { barFor } from '@/domain/barbell'
import { formatDuration, formatSet, formatWeight } from '@/domain/format'
import type { Exercise, SetEntry } from '@/domain/gymData'
import { suggestNextSet, type SetValues } from '@/domain/nextSet'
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

const gymStore = useGymStore()
const settingsStore = useSettingsStore()
const restTimer = useRestTimerStore()

const form = useSetForm({ weight: 'set-weight', reps: 'set-reps' })
const { values, errors, fill, validate } = form

const setNumber = computed(() => props.todaySets.length + 1)
const suggestion = computed(() => suggestNextSet(props.todaySets, props.previousSets))
const bar = computed(() => barFor(props.exercise))
/** As many sets as last time: another one is possible, but no longer the obvious next step. */
const planDone = computed(
  () => props.previousSets.length > 0 && props.todaySets.length >= props.previousSets.length,
)
const restSeconds = computed(() => props.exercise.restSeconds ?? settingsStore.settings.restSeconds)

const lastSaved = ref<{ id: string; text: string; set: string; record: string } | null>(null)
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
  return suggestion.value ? '' : 'Trag deinen ersten Satz ein.'
})

function markEdited() {
  edited = true
}

function describeRecord(set: SetValues, kinds: RecordKind[]) {
  if (kinds.includes('reps')) return `${set.reps} Wiederholungen`
  if (kinds.includes('weight')) return formatSet(set)
  const estimate = formatWeight(roundEstimate(estimatedOneRepMax(set.weight, set.reps)))
  return `Maximum ca. ${estimate} kg`
}

function save() {
  if (!edited && Date.now() - lastSavedAt < DOUBLE_SUBMIT_WINDOW_MS) return
  const set = validate()
  if (!set) return

  // Records compare against every earlier set, so check before the new one exists.
  const kinds = recordsForNewSet(recordStats(props.exercise.history).records, set)
  const text = `Satz ${setNumber.value} gespeichert`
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
    set: formatSet(set),
    record: kinds.length > 0 ? describeRecord(set, kinds) : '',
  }
  if (settingsStore.settings.restAutoStart) startRest()
  // Moving on from a text field also closes the on-screen keyboard.
  void focusById('save-set')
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

// The saved set can also be deleted through its tile; then there is nothing left to undo.
watch(
  () => props.todaySets.some((set) => set.id === lastSaved.value?.id),
  (exists) => {
    if (!exists) lastSaved.value = null
  },
)
</script>

<template>
  <form novalidate aria-label="Satz eintragen" @submit.prevent="save">
    <!-- A record is the one loud moment in the app. -->
    <div
      class="my-2 flex min-h-12 flex-wrap items-center gap-x-2 font-semibold"
      :class="{ record: lastSaved?.record }"
    >
      <div class="min-w-0 flex-[1_1_10rem]" aria-live="polite">
        <p v-if="lastSaved?.record" class="flex items-center gap-2.5">
          <span class="trophy flex size-9 shrink-0 items-center justify-center rounded-full bg-day">
            <AppIcon name="trophy" class="text-black" />
          </span>
          <span class="min-w-0 leading-tight">
            Neuer Rekord: <span class="whitespace-nowrap">{{ lastSaved.record }}</span>
          </span>
        </p>
        <p v-else-if="lastSaved" class="flex items-center gap-2">
          <AppIcon name="check" class="[stroke-width:3]" />
          <span class="min-w-0 leading-tight">
            {{ lastSaved.text }}<span class="sr-only">: {{ lastSaved.set }}</span>
          </span>
        </p>
        <p v-else class="text-center text-fg-subtle">{{ hint }}</p>
      </div>
      <button
        v-if="lastSaved"
        type="button"
        class="btn -mr-3 shrink-0 px-3"
        :class="{ 'btn-quiet': !lastSaved.record }"
        @click="undo"
      >
        Rückgängig
      </button>
    </div>

    <BarbellPlates v-if="bar > 0" class="my-2" :weight="values.weight" :bar="bar" />
    <SetFields :form="form" @edited="markEdited" />
    <p v-if="errors.form" class="field-error text-center" role="alert">{{ errors.form }}</p>

    <div class="dock flex flex-wrap gap-2">
      <button
        id="save-set"
        type="submit"
        class="save btn flex-[1_1_10rem] px-2"
        :class="planDone ? 'btn-secondary' : 'btn-day'"
      >
        Satz {{ setNumber }} speichern
      </button>
      <button
        v-if="!restTimer.running"
        type="button"
        class="btn btn-secondary px-5"
        :aria-label="`Pause starten, ${formatDuration(restSeconds)} Minuten`"
        @click="startRest"
      >
        <AppIcon name="clock" />
        {{ formatDuration(restSeconds) }}
      </button>
    </div>
  </form>
</template>

<style scoped>
/* The save button stays in thumb reach, whatever is above it. */
.dock {
  position: sticky;
  bottom: var(--timer-height);
  z-index: 20;
  margin-inline: -1.25rem;
  padding: 0.75rem 1.25rem max(0.75rem, env(safe-area-inset-bottom));
  background: var(--gb-page);
}

.dock > .btn {
  min-height: 4rem;
}

.save {
  font-size: 1.25rem;
}

@media (max-width: 23rem), (max-height: 38rem) {
  .dock > .btn {
    min-height: 3.5rem;
  }

  .save {
    font-size: 1.125rem;
  }
}

.record {
  border-radius: 1.5rem;
  background: #000;
  padding-inline: 0.375rem 1.25rem;
  color: #fff;
  --gb-focus: #fff;
  animation: record 420ms cubic-bezier(0.3, 1.6, 0.5, 1);
}

:root.dark .record {
  background: var(--gb-surface);
}

.trophy {
  animation: trophy 700ms cubic-bezier(0.3, 1.6, 0.5, 1);
}

@keyframes record {
  from {
    opacity: 0;
    scale: 0.85;
  }
}

@keyframes trophy {
  from {
    rotate: -50deg;
    scale: 0.3;
  }
}
</style>
