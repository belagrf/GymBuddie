<script setup lang="ts">
import ExerciseForm, { type ExerciseFormValues } from '@/components/ExerciseForm.vue'
import { focusById } from '@/composables/focus'
import { barFor } from '@/domain/barbell'
import type { Category, Exercise } from '@/domain/gymData'
import { useGymStore } from '@/stores/gymStore'
import { ref } from 'vue'

const props = defineProps<{ category: Category; exercise: Exercise }>()
const emit = defineEmits<{ close: [status: string]; deleted: [] }>()

const gymStore = useGymStore()
const error = ref('')
const confirmingDelete = ref(false)

function save({ name, videoUrl, restSeconds, barKg, categoryId }: ExerciseFormValues) {
  const result = gymStore.updateExercise(props.exercise.id, {
    name,
    videoUrl,
    restSeconds,
    // A bar guessed from the name stays a guess, so it follows when the name changes.
    ...(barKg === undefined || barKg === barFor(props.exercise) ? {} : { barKg }),
    categoryId,
  })
  if (result.ok) emit('close', 'Übung geändert.')
  else error.value = result.error
}

function askToDelete() {
  error.value = ''
  confirmingDelete.value = true
  void focusById('delete-exercise-cancel')
}

function cancelDelete() {
  confirmingDelete.value = false
  void focusById('delete-exercise')
}

function deleteExercise() {
  const result = gymStore.deleteExercise(props.category.id, props.exercise.id)
  if (result.ok) emit('deleted')
  else error.value = result.error
}
</script>

<template>
  <ExerciseForm
    form-id="edit-exercise"
    title="Übung bearbeiten"
    submit-label="Speichern"
    cancel-label="Abbrechen"
    :category-id="category.id"
    :exercise="exercise"
    :categories="gymStore.categories"
    :error="error"
    @submit="save"
    @cancel="emit('close', '')"
  >
    <div class="mt-3">
      <div
        v-if="confirmingDelete"
        class="confirm-danger"
        role="group"
        aria-label="Löschen der Übung bestätigen"
      >
        <p>
          „{{ exercise.name }}“ mit
          {{
            exercise.history.length === 1
              ? 'einem Trainingstag'
              : `${exercise.history.length} Trainingstagen`
          }}
          löschen? Das lässt sich nicht rückgängig machen.
        </p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button type="button" class="btn btn-danger" @click="deleteExercise">
            Endgültig löschen
          </button>
          <button
            id="delete-exercise-cancel"
            type="button"
            class="btn btn-secondary"
            @click="cancelDelete"
          >
            Behalten
          </button>
        </div>
      </div>
      <button
        v-else
        id="delete-exercise"
        type="button"
        class="btn btn-quiet-danger -ml-5"
        @click="askToDelete"
      >
        Übung löschen
      </button>
    </div>
  </ExerciseForm>
</template>
