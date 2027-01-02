<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import ExerciseForm, { type ExerciseFormValues } from '@/components/ExerciseForm.vue'
import { focusById } from '@/composables/focus'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { formatRelativeDay, formatSets } from '@/domain/format'
import type { Category } from '@/domain/gymData'
import { setsInOrder } from '@/domain/sessions'
import { useGymStore } from '@/stores/gymStore'
import { useUiStore } from '@/stores/uiStore'
import { computed, ref } from 'vue'

const props = defineProps<{
  category: Category
  today: string
  /** Opens the exercise form right away, for a category that was just created. */
  startAdding?: boolean
}>()

const gymStore = useGymStore()
const uiStore = useUiStore()
const { message: status, show: showStatus } = useTransientMessage(6_000)

const adding = ref(props.startAdding)
const formKey = ref(0)
const formError = ref('')

const collapsed = computed(() => uiStore.isCategoryCollapsed(props.category.id))

function latest(dates: (string | undefined)[]) {
  return dates.reduce((newest, date) => (date && (!newest || date > newest) ? date : newest), '')
}

/** When the category was trained last, and the last time before today. */
const lastDate = computed(() => latest(props.category.exercises.map((e) => e.history[0]?.date)))
const lastDateBefore = computed(() =>
  latest(
    props.category.exercises.map(
      ({ history }) => history.find((session) => session.date !== props.today)?.date,
    ),
  ),
)

const rows = computed(() =>
  props.category.exercises.map((exercise) => {
    const session = exercise.history[0]
    const isToday = session?.date === props.today
    if (!session) return { id: exercise.id, name: exercise.name, isToday, summary: '' }

    // Only exercises that were skipped the last time need a date of their own.
    const when = isToday || session.date !== lastDateBefore.value ? session.date : null
    const sets = formatSets(setsInOrder(session))
    const day = when ? formatRelativeDay(when, props.today) : ''
    return {
      id: exercise.id,
      name: exercise.name,
      isToday,
      summary: day ? `${day.charAt(0).toUpperCase()}${day.slice(1)}: ${sets}` : sets,
    }
  }),
)

function openForm() {
  formError.value = ''
  adding.value = true
}

function closeForm() {
  adding.value = false
  void focusById(`add-exercise-${props.category.id}`)
}

function addExercise({ name, videoUrl }: ExerciseFormValues, finished: boolean) {
  const result = gymStore.addExercise(props.category.id, name, videoUrl)
  if (!result.ok) {
    formError.value = result.error
    return
  }
  formError.value = ''
  showStatus(`„${name}“ hinzugefügt.`)
  // A plan usually gets several exercises in a row, so the form is ready for the next one.
  if (finished) closeForm()
  else formKey.value += 1
}
</script>

<template>
  <section class="pt-6" :aria-labelledby="`category-${category.id}`">
    <h2 :id="`category-${category.id}`">
      <button
        :id="`category-toggle-${category.id}`"
        type="button"
        class="flex min-h-12 w-full flex-wrap items-center gap-x-3 rounded-lg text-left hover:bg-surface-hover"
        :aria-expanded="!collapsed"
        :aria-controls="`category-content-${category.id}`"
        @click="uiStore.toggleCategory(category.id)"
      >
        <span class="min-w-0 flex-[1_1_7rem] font-display text-3xl font-semibold break-words">
          {{ category.name }}
        </span>
        <span v-if="lastDate" class="shrink-0 text-fg-subtle">
          <span class="sr-only">zuletzt </span>{{ formatRelativeDay(lastDate, today) }}
        </span>
        <AppIcon
          name="down"
          class="text-fg-subtle transition-transform"
          :class="{ 'rotate-180': !collapsed }"
        />
      </button>
    </h2>

    <div v-show="!collapsed" :id="`category-content-${category.id}`">
      <ul class="border-t border-line-strong">
        <li v-for="row in rows" :key="row.id" class="border-b border-line">
          <RouterLink
            :id="`exercise-link-${row.id}`"
            :to="{ name: 'exercise', params: { exerciseId: row.id } }"
            class="flex min-h-16 items-center gap-3 rounded-lg py-2 hover:bg-surface-hover"
          >
            <span class="min-w-0 flex-1">
              <span class="block text-lg leading-6 font-semibold break-words">{{ row.name }}</span>
              <span
                class="block break-words tabular-nums"
                :class="row.isToday ? 'text-success-fg' : 'text-fg-subtle'"
              >
                {{ row.summary || 'Noch keine Sätze' }}
              </span>
            </span>
            <AppIcon
              :name="row.isToday ? 'check' : 'right'"
              :class="row.isToday ? 'text-success-fg' : 'text-fg-subtle'"
            />
          </RouterLink>
        </li>
      </ul>

      <ExerciseForm
        v-if="adding"
        :key="formKey"
        class="mt-3"
        :form-id="`new-exercise-${category.id}`"
        :title="`Neue Übung für ${category.name}`"
        submit-label="Übung hinzufügen"
        :cancel-label="rows.length > 0 ? 'Fertig' : 'Abbrechen'"
        :saves-on-close="rows.length > 0"
        :category-id="category.id"
        :error="formError"
        @submit="addExercise"
        @cancel="closeForm"
      />
      <button
        v-else
        :id="`add-exercise-${category.id}`"
        type="button"
        class="btn btn-quiet -ml-4"
        :aria-label="`Übung zu ${category.name} hinzufügen`"
        @click="openForm"
      >
        <AppIcon name="plus" />
        Übung
      </button>
      <p class="text-success-fg" aria-live="polite">{{ status }}</p>
    </div>
  </section>
</template>
