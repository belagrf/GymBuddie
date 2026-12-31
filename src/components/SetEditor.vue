<script setup lang="ts">
import { focusById } from '@/composables/focus'
import { useSetForm } from '@/composables/useSetForm'
import { formatSet } from '@/domain/format'
import type { SetEntry } from '@/domain/gymData'
import { useGymStore } from '@/stores/gymStore'
import { ref } from 'vue'

const props = defineProps<{
  exerciseId: string
  set: SetEntry
  /** Names the set in full, e.g. "Satz 2 vom 27.12.2026". */
  label: string
}>()

const emit = defineEmits<{ close: [status: string]; deleted: [status: string] }>()

const gymStore = useGymStore()
const ids = { weight: `edit-weight-${props.set.id}`, reps: `edit-reps-${props.set.id}` }
const { values, errors, fill, validate } = useSetForm(ids)
const confirmingDelete = ref(false)

fill(props.set)
void focusById(ids.weight)

function save() {
  const set = validate()
  if (!set) return
  const result = gymStore.updateSet(props.exerciseId, props.set.id, set)
  if (!result.ok) {
    errors.form = `Der Satz wurde nicht geändert. ${result.error}`
    return
  }
  emit('close', 'Satz geändert.')
}

function askToDelete() {
  errors.form = ''
  confirmingDelete.value = true
  void focusById(`delete-cancel-${props.set.id}`)
}

function cancelDelete() {
  confirmingDelete.value = false
  void focusById(`delete-set-${props.set.id}`)
}

function deleteSet() {
  const result = gymStore.deleteSet(props.exerciseId, props.set.id)
  if (!result.ok) {
    errors.form = `Der Satz wurde nicht gelöscht. ${result.error}`
    return
  }
  emit('deleted', 'Satz gelöscht.')
}
</script>

<template>
  <form
    class="rounded-lg bg-surface p-3"
    novalidate
    :aria-label="`${label} ändern`"
    @submit.prevent="save"
    @keydown.esc="emit('close', '')"
  >
    <div class="grid grid-cols-2 gap-3">
      <div class="min-w-0">
        <label :for="ids.weight" class="field-label">Gewicht (kg)</label>
        <input
          :id="ids.weight"
          v-model="values.weight"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          class="field"
          :aria-invalid="Boolean(errors.weight)"
          :aria-describedby="errors.weight ? `${ids.weight}-error` : undefined"
        />
      </div>
      <div class="min-w-0">
        <label :for="ids.reps" class="field-label">Wiederholungen</label>
        <input
          :id="ids.reps"
          v-model="values.reps"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          class="field"
          :aria-invalid="Boolean(errors.reps)"
          :aria-describedby="errors.reps ? `${ids.reps}-error` : undefined"
        />
      </div>
    </div>
    <p v-if="errors.weight" :id="`${ids.weight}-error`" class="field-error">{{ errors.weight }}</p>
    <p v-if="errors.reps" :id="`${ids.reps}-error`" class="field-error">{{ errors.reps }}</p>
    <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>

    <div
      v-if="confirmingDelete"
      class="confirm-danger mt-3"
      role="group"
      :aria-label="`Löschen von ${label} bestätigen`"
    >
      <p>{{ label }} ({{ formatSet(set) }}) löschen?</p>
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="btn btn-danger" @click="deleteSet">Löschen</button>
        <button
          :id="`delete-cancel-${set.id}`"
          type="button"
          class="btn btn-secondary"
          @click="cancelDelete"
        >
          Behalten
        </button>
      </div>
    </div>
    <div v-else class="mt-3 flex flex-wrap gap-2">
      <button type="submit" class="btn btn-primary">Speichern</button>
      <button type="button" class="btn btn-secondary" @click="emit('close', '')">Abbrechen</button>
      <button
        :id="`delete-set-${set.id}`"
        type="button"
        class="btn text-danger-fg hover:bg-danger-tint"
        @click="askToDelete"
      >
        Satz löschen
      </button>
    </div>
  </form>
</template>
