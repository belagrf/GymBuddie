<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import CategoryForm from '@/components/CategoryForm.vue'
import ColorPicker from '@/components/ColorPicker.vue'
import { focusById } from '@/composables/focus'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { dayStyle, type CategoryColor } from '@/domain/colors'
import { useGymStore, type ActionResult, type Category } from '@/stores/gymStore'
import { ref } from 'vue'

type Kind = 'category' | 'exercise'

const gymStore = useGymStore()
const { message: status, show: showStatus } = useTransientMessage()
const error = ref('')
const editingId = ref<string | null>(null)
const chosenColor = ref<CategoryColor>()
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

function startEditing(category: Category) {
  deletingId.value = null
  chosenColor.value = category.color
  editingId.value = category.id
}

function closeEditor(categoryId: string) {
  editingId.value = null
  void focusById(`edit-category-${categoryId}`)
}

function save(category: Category, name: string) {
  const color = chosenColor.value
  const result = gymStore.updateCategory(category.id, { name, ...(color ? { color } : {}) })
  if (!result.ok) return result.error
  showStatus(`Kategorie „${name}“ geändert.`)
  closeEditor(category.id)
  return ''
}

function askToDelete(categoryId: string) {
  error.value = ''
  editingId.value = null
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
  void focusById(...(next ? [`edit-category-${next.id}`] : []), 'screen-title')
}

const OFFSETS = [
  { offset: -1, icon: 'up', text: 'nach oben' },
  { offset: 1, icon: 'down', text: 'nach unten' },
] as const

const moveButtonClass =
  'inline-flex size-12 shrink-0 items-center justify-center rounded-full hover:bg-surface-hover aria-disabled:cursor-not-allowed aria-disabled:opacity-30 aria-disabled:hover:bg-transparent'
</script>

<template>
  <div>
    <p v-if="gymStore.categories.length === 0">Der Plan ist leer.</p>
    <p v-else class="text-fg-subtle">
      Die Reihenfolge der Kategorien ist auch die deiner Trainingstage. Eine Übung umbenennen,
      verschieben oder löschen kannst du auf ihrer eigenen Seite über den Stift.
    </p>
    <p v-if="error" class="field-error" role="alert">{{ error }}</p>
    <p class="sr-only" aria-live="polite">{{ status }}</p>

    <ol class="mt-5 space-y-4">
      <li
        v-for="(category, categoryIndex) in gymStore.categories"
        :key="category.id"
        class="overflow-hidden rounded-[1.875rem] bg-surface"
        :style="dayStyle(category.color)"
      >
        <div class="on-day px-5 pt-3 pb-3">
          <div class="flex items-center">
            <h2 class="display min-w-0 flex-1 text-2xl break-words hyphens-auto">
              {{ category.name }}
            </h2>
            <button
              v-for="{ offset, icon, text } in OFFSETS"
              :id="buttonId('category', category.id, offset)"
              :key="icon"
              type="button"
              :class="[moveButtonClass, 'last:-mr-3']"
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
              <AppIcon :name="icon" class="size-6" />
            </button>
          </div>

          <CategoryForm
            v-if="editingId === category.id"
            class="panel my-2"
            :form-id="`edit-category-input-${category.id}`"
            label="Name der Kategorie"
            submit-label="Speichern"
            :initial-name="category.name"
            cancelable
            focus-on-open
            :save="(name) => save(category, name)"
            @cancel="closeEditor(category.id)"
          >
            <ColorPicker v-model="chosenColor" class="mt-4" :name="`color-${category.id}`" />
          </CategoryForm>
          <div
            v-else-if="deletingId === category.id"
            class="confirm-danger my-2"
            role="group"
            :aria-label="`Löschen der Kategorie ${category.name} bestätigen`"
          >
            <p class="font-semibold">
              „{{ category.name }}“ mit
              {{
                category.exercises.length === 1
                  ? 'einer Übung'
                  : `${category.exercises.length} Übungen`
              }}
              und allen Sätzen löschen? Das lässt sich nicht rückgängig machen.
            </p>
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" class="btn btn-danger" @click="deleteCategory(category)">
                Endgültig löschen
              </button>
              <button
                :id="`delete-category-cancel-${category.id}`"
                type="button"
                class="btn bg-white"
                @click="cancelDelete(category.id)"
              >
                Behalten
              </button>
            </div>
          </div>
          <div v-else class="-ml-5 flex flex-wrap">
            <button
              :id="`edit-category-${category.id}`"
              type="button"
              class="btn btn-quiet"
              :aria-label="`Name und Farbe von ${category.name} ändern`"
              @click="startEditing(category)"
            >
              Name und Farbe
            </button>
            <button
              :id="`delete-category-${category.id}`"
              type="button"
              class="btn btn-quiet"
              :aria-label="`Kategorie ${category.name} löschen`"
              @click="askToDelete(category.id)"
            >
              Löschen
            </button>
          </div>
        </div>

        <ol v-if="category.exercises.length > 0" class="px-5 py-1">
          <li
            v-for="(exercise, exerciseIndex) in category.exercises"
            :key="exercise.id"
            class="flex min-h-14 items-center border-line not-first:border-t-2"
          >
            <span class="min-w-0 flex-1 py-2 text-lg font-semibold break-words hyphens-auto">
              {{ exercise.name }}
            </span>
            <button
              v-for="{ offset, icon, text } in OFFSETS"
              :id="buttonId('exercise', exercise.id, offset)"
              :key="icon"
              type="button"
              :class="[moveButtonClass, 'last:-mr-3']"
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
