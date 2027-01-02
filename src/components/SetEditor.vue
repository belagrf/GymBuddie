<script setup lang="ts">
import SetFields from '@/components/SetFields.vue'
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
const form = useSetForm(ids)
const { errors, fill, validate } = form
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
    novalidate
    :aria-label="`${label} ändern`"
    @submit.prevent="save"
    @keydown.esc="emit('close', '')"
  >
    <p class="mb-3 text-center font-bold">{{ label }} ändern</p>
    <SetFields :form="form" />
    <p v-if="errors.form" class="field-error text-center" role="alert">{{ errors.form }}</p>

    <div
      v-if="confirmingDelete"
      class="confirm-danger mt-3"
      role="group"
      :aria-label="`Löschen von ${label} bestätigen`"
    >
      <p class="font-semibold">{{ label }} ({{ formatSet(set) }}) löschen?</p>
      <div class="mt-3 flex flex-wrap gap-2">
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
    <div v-else class="mt-3 flex flex-wrap justify-center gap-2">
      <button type="submit" class="btn btn-primary flex-1">Speichern</button>
      <button type="button" class="btn btn-secondary flex-1" @click="emit('close', '')">
        Abbrechen
      </button>
      <button
        :id="`delete-set-${set.id}`"
        type="button"
        class="btn btn-quiet-danger w-full"
        @click="askToDelete"
      >
        Satz löschen
      </button>
    </div>
  </form>
</template>
