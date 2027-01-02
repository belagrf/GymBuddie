<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import ExerciseForm, { type ExerciseFormValues } from '@/components/ExerciseForm.vue'
import { focusById } from '@/composables/focus'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { dayStyle } from '@/domain/colors'
import { formatRelativeDay, formatSets } from '@/domain/format'
import type { Category } from '@/domain/gymData'
import { exerciseProgress, nextExercise } from '@/domain/overview'
import { setsInOrder } from '@/domain/sessions'
import { useGymStore } from '@/stores/gymStore'
import { computed, ref } from 'vue'

/** More pips than this would squeeze the name; the text says the same. */
const MAX_PIPS = 6

const props = defineProps<{
  category: Category
  today: string
  open: boolean
  /** Opens the exercise form right away, for a category that was just created. */
  startAdding?: boolean
}>()

const emit = defineEmits<{ toggle: [] }>()

const gymStore = useGymStore()
const { message: status, show: showStatus } = useTransientMessage(6_000)

const adding = ref(props.startAdding)
const formKey = ref(0)
const formError = ref('')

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
    const progress = exerciseProgress(exercise, props.today)
    const row = { id: exercise.id, name: exercise.name, ...progress }
    if (!session) return { ...row, summary: 'Noch keine Sätze' }

    // Only exercises that were skipped the last time need a date of their own.
    const when =
      session.date === props.today || session.date !== lastDateBefore.value ? session.date : null
    const sets = formatSets(setsInOrder(session))
    const day = when ? formatRelativeDay(when, props.today) : ''
    return {
      ...row,
      summary: day ? `${day.charAt(0).toUpperCase()}${day.slice(1)}: ${sets}` : sets,
    }
  }),
)

const startedToday = computed(() => lastDate.value === props.today)
const next = computed(() => nextExercise(props.category, props.today))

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
  <section
    class="band on-day"
    :class="{ 'band-open': open }"
    :style="dayStyle(category.color)"
    :aria-labelledby="`category-${category.id}`"
  >
    <h2 :id="`category-${category.id}`">
      <button
        :id="`category-toggle-${category.id}`"
        type="button"
        class="screen flex min-h-20 flex-wrap items-baseline gap-x-4 pt-6 pb-4 text-left -outline-offset-8"
        :aria-expanded="open"
        :aria-controls="`category-content-${category.id}`"
        @click="emit('toggle')"
      >
        <span class="display min-w-0 flex-[1_1_7rem] text-[2rem] break-words hyphens-auto">
          {{ category.name }}
        </span>
        <span v-if="lastDate" class="shrink-0 font-semibold">
          <span class="sr-only">zuletzt </span>{{ formatRelativeDay(lastDate, today) }}
        </span>
      </button>
    </h2>

    <div :id="`category-content-${category.id}`" class="band-body">
      <div class="min-h-0 overflow-hidden">
        <div class="screen pb-4">
          <ul>
            <li v-for="row in rows" :key="row.id" class="border-t-2 border-line">
              <RouterLink
                :id="`exercise-link-${row.id}`"
                :to="{ name: 'exercise', params: { exerciseId: row.id } }"
                class="-mx-2 flex min-h-16 items-center gap-4 rounded-xl px-2 py-2.5 -outline-offset-2 hover:bg-surface-hover"
              >
                <span class="min-w-0 flex-1">
                  <span class="block text-lg leading-6 font-bold break-words hyphens-auto">
                    {{ row.name }}
                  </span>
                  <span class="block break-words text-fg-subtle">
                    {{ row.summary }}
                  </span>
                </span>
                <span
                  v-if="row.complete"
                  class="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent"
                >
                  <AppIcon name="check" class="size-5 [stroke-width:3]" />
                  <span class="sr-only">geschafft</span>
                </span>
                <!-- One pip per set of last time; they fill up during the training. -->
                <span
                  v-else-if="row.planned > 0 && row.planned <= MAX_PIPS"
                  class="flex shrink-0 gap-1"
                  aria-hidden="true"
                >
                  <span
                    v-for="pip in row.planned"
                    :key="pip"
                    class="h-6 w-2.5 rounded-full"
                    :class="pip <= row.done ? 'bg-accent' : 'bg-black/20'"
                  />
                </span>
                <AppIcon v-else name="right" />
              </RouterLink>
            </li>
          </ul>

          <RouterLink
            v-if="next && !adding"
            :to="{ name: 'exercise', params: { exerciseId: next.id } }"
            class="btn btn-primary mt-3 min-h-15 w-full text-lg"
          >
            {{ startedToday ? `Weiter mit ${next.name}` : 'Training starten' }}
          </RouterLink>
          <p v-else-if="startedToday && !adding" class="display mt-5 text-2xl">
            Geschafft für heute.
          </p>

          <ExerciseForm
            v-if="adding"
            :key="formKey"
            class="mt-1"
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
            class="btn btn-quiet mt-1 w-full"
            :aria-label="`Übung zu ${category.name} hinzufügen`"
            @click="openForm"
          >
            <AppIcon name="plus" />
            Übung
          </button>
          <p class="text-center font-semibold" aria-live="polite">{{ status }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Like plates on a stack: each band covers the lower edge of the one before it. */
.band {
  --overlap: 1.875rem;
  position: relative;
  border-radius: var(--overlap) var(--overlap) 0 0;
  padding-bottom: var(--overlap);
}

.band + .band {
  margin-top: calc(-1 * var(--overlap));
}

.band-open {
  view-transition-name: day;
}

.band-body {
  display: grid;
  grid-template-rows: 0fr;
  visibility: hidden;
  transition:
    grid-template-rows 320ms cubic-bezier(0.3, 0.9, 0.3, 1),
    visibility 320ms;
}

.band-open .band-body {
  grid-template-rows: 1fr;
  visibility: visible;
}
</style>
