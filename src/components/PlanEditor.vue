<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import CategoryForm from '@/components/CategoryForm.vue'
import { focusById } from '@/composables/focus'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { useGymStore, type ActionResult, type Category } from '@/stores/gymStore'
import { ref } from 'vue'

type Kind = 'category' | 'exercise'

const gymStore = useGymStore()
const { message: status, show: showStatus } = useTransientMessage()
const error = ref('')
const renamingId = ref<string | null>(null)
const deletingId = ref<string | null>(null)

function buttonId(kind: Kind, id: string, offset: -1 | 1) {
  return `move-${kind}-${offset < 0 ? 'up' : 'down'}-${id}`
}

/** Buttons stay focusable at the edges (aria-disabled), so focus can follow the moved entry. */
function move(
  kind: Kind,
  entry: { id: string; name: string },
  position: { index: number; count: number },
  offset: -1 | 1,
  action: () => ActionResult,
) {
  error.value = ''
  const target = position.index + offset
  if (target < 0 || target >= position.count) return

  const result = action()
  if (!result.ok) {
    error.value = result.error
    return
  }
  showStatus(`${entry.name}: Position ${target + 1} von ${position.count}.`)
  void focusById(buttonId(kind, entry.id, offset))
}

function startRename(categoryId: string) {
  deletingId.value = null
  renamingId.value = categoryId
}

function closeRename(categoryId: string) {
  renamingId.value = null
  void focusById(`rename-category-${categoryId}`)
}

function rename(category: Category, name: string) {
  const result = gymStore.renameCategory(category.id, name)
  if (!result.ok) return result.error
  showStatus(`Kategorie heißt jetzt „${name}“.`)
  closeRename(category.id)
  return ''
}

function askToDelete(categoryId: string) {
  error.value = ''
  renamingId.value = null
  deletingId.value = categoryId
  void focusById(`delete-category-cancel-${categoryId}`)
}

function cancelDelete(categoryId: string) {
  deletingId.value = null
  void focusById(`delete-category-${categoryId}`)
}

function deleteCategory(category: Category) {
  const index = gymStore.categories.findIndex((candidate) => candidate.id === category.id)
  const result = gymStore.deleteCategory(category.id)
  if (!result.ok) {
    error.value = result.error
    return
  }
  deletingId.value = null
  showStatus(`Kategorie „${category.name}“ gelöscht.`)
  const next = gymStore.categories[index] ?? gymStore.categories[index - 1]
  void focusById(...(next ? [`rename-category-${next.id}`] : []), 'screen-title')
}

const OFFSETS = [
  { offset: -1, icon: 'up', text: 'nach oben' },
  { offset: 1, icon: 'down', text: 'nach unten' },
] as const

const moveButtonClass =
  'btn btn-secondary w-11 px-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-surface'
</script>

<template>
  <div class="max-w-2xl">
    <p v-if="gymStore.categories.length === 0">Der Plan ist leer.</p>
    <p v-else class="text-fg-subtle">
      Die Pfeile ändern die Reihenfolge. Zum Umbenennen, Verschieben oder Löschen einer Übung öffne
      sie im Trainingsplan und tippe auf „Bearbeiten“.
    </p>
    <p v-if="error" class="field-error" role="alert">{{ error }}</p>
    <p class="sr-only" aria-live="polite">{{ status }}</p>

    <ol>
      <li v-for="(category, categoryIndex) in gymStore.categories" :key="category.id" class="pt-6">
        <div class="flex items-center gap-2">
          <h2 class="min-w-0 flex-1 font-display text-3xl font-semibold break-words">
            {{ category.name }}
          </h2>
          <button
            v-for="{ offset, icon, text } in OFFSETS"
            :id="buttonId('category', category.id, offset)"
            :key="icon"
            type="button"
            :class="moveButtonClass"
            :aria-label="`Kategorie ${category.name} ${text}`"
            :aria-disabled="categoryIndex === (offset < 0 ? 0 : gymStore.categories.length - 1)"
            @click="
              move(
                'category',
                category,
                { index: categoryIndex, count: gymStore.categories.length },
                offset,
                () => gymStore.moveCategory(category.id, offset),
              )
            "
          >
            <AppIcon :name="icon" />
          </button>
        </div>

        <CategoryForm
          v-if="renamingId === category.id"
          class="my-2 rounded-lg bg-surface p-4"
          :form-id="`rename-category-input-${category.id}`"
          label="Neuer Name der Kategorie"
          submit-label="Umbenennen"
          :initial-name="category.name"
          cancelable
          focus-on-open
          :save="(name) => rename(category, name)"
          @cancel="closeRename(category.id)"
        />
        <div
          v-else-if="deletingId === category.id"
          class="confirm-danger my-2"
          role="group"
          :aria-label="`Löschen der Kategorie ${category.name} bestätigen`"
        >
          <p>
            „{{ category.name }}“ mit
            {{
              category.exercises.length === 1
                ? 'einer Übung'
                : `${category.exercises.length} Übungen`
            }}
            und allen Sätzen löschen? Das lässt sich nicht rückgängig machen.
          </p>
          <div class="mt-2 flex flex-wrap gap-2">
            <button type="button" class="btn btn-danger" @click="deleteCategory(category)">
              Endgültig löschen
            </button>
            <button
              :id="`delete-category-cancel-${category.id}`"
              type="button"
              class="btn btn-secondary"
              @click="cancelDelete(category.id)"
            >
              Behalten
            </button>
          </div>
        </div>
        <div v-else class="-ml-4 flex flex-wrap">
          <button
            :id="`rename-category-${category.id}`"
            type="button"
            class="btn btn-quiet"
            :aria-label="`Kategorie ${category.name} umbenennen`"
            @click="startRename(category.id)"
          >
            Umbenennen
          </button>
          <button
            :id="`delete-category-${category.id}`"
            type="button"
            class="btn text-danger-fg hover:bg-danger-tint"
            :aria-label="`Kategorie ${category.name} löschen`"
            @click="askToDelete(category.id)"
          >
            Löschen
          </button>
        </div>

        <ol class="border-t border-line-strong">
          <li
            v-for="(exercise, exerciseIndex) in category.exercises"
            :key="exercise.id"
            class="flex items-center gap-2 border-b border-line py-1.5"
          >
            <span class="min-w-0 flex-1 text-lg break-words">{{ exercise.name }}</span>
            <button
              v-for="{ offset, icon, text } in OFFSETS"
              :id="buttonId('exercise', exercise.id, offset)"
              :key="icon"
              type="button"
              :class="moveButtonClass"
              :aria-label="`Übung ${exercise.name} ${text}`"
              :aria-disabled="exerciseIndex === (offset < 0 ? 0 : category.exercises.length - 1)"
              @click="
                move(
                  'exercise',
                  exercise,
                  { index: exerciseIndex, count: category.exercises.length },
                  offset,
                  () => gymStore.moveExercise(category.id, exercise.id, offset),
                )
              "
            >
              <AppIcon :name="icon" />
            </button>
          </li>
        </ol>
      </li>
    </ol>
  </div>
</template>
