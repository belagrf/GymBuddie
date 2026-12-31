<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import ExerciseSettings from '@/components/ExerciseSettings.vue'
import ProgressChart from '@/components/ProgressChart.vue'
import ScreenHeader from '@/components/ScreenHeader.vue'
import SessionHistory from '@/components/SessionHistory.vue'
import SetLogger from '@/components/SetLogger.vue'
import SetTable from '@/components/SetTable.vue'
import StorageNotice from '@/components/StorageNotice.vue'
import { focusById } from '@/composables/focus'
import { useBackNavigation } from '@/composables/useBackNavigation'
import { useToday } from '@/composables/useToday'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { formatRelativeDay, formatSet, formatWeight } from '@/domain/format'
import { normalizeVideoUrl } from '@/domain/gymData'
import { setsInOrder, splitHistory } from '@/domain/sessions'
import { progressSeries, recordStats, roundEstimate } from '@/domain/stats'
import { useGymStore } from '@/stores/gymStore'
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps<{ exerciseId: string }>()

const gymStore = useGymStore()
const today = useToday()
const goBack = useBackNavigation()
const { message: status, show: showStatus } = useTransientMessage()

const located = computed(() => gymStore.locateExercise(props.exerciseId))
const history = computed(() => splitHistory(located.value?.exercise.history ?? [], today.value))
const todaySets = computed(() => setsInOrder(history.value.current))
const previousSets = computed(() => setsInOrder(history.value.earlier[0]))

const stats = computed(() => recordStats(located.value?.exercise.history ?? []))
const series = computed(() => progressSeries(located.value?.exercise.history ?? []))
const guideUrl = computed(() => normalizeVideoUrl(located.value?.exercise.videoUrl) || null)

const subtitle = computed(() => {
  const last = history.value.earlier[0]
  const category = located.value?.category.name ?? ''
  return last ? `${category}, zuletzt ${formatRelativeDay(last.date, today.value)}` : category
})

/** The next exercise of the category without a set today, once this one is as far as last time. */
const nextExercise = computed(() => {
  if (!located.value || todaySets.value.length === 0) return null
  if (todaySets.value.length < previousSets.value.length) return null
  const { category, exercise } = located.value
  const index = category.exercises.findIndex((candidate) => candidate.id === exercise.id)
  return (
    category.exercises
      .slice(index + 1)
      .find((candidate) => candidate.history[0]?.date !== today.value) ?? null
  )
})

const editingExercise = ref(false)
const editingSetId = ref<string | null>(null)

// The set can also disappear through "Rückgängig" or another tab, without its editor closing.
watch(
  () => located.value?.exercise.history,
  (sessions) => {
    const exists = sessions?.some(({ sets }) => sets.some((set) => set.id === editingSetId.value))
    if (!exists) editingSetId.value = null
  },
  { deep: true },
)

function closeSettings(message: string) {
  editingExercise.value = false
  if (message) showStatus(message)
  void focusById('edit-exercise-btn')
}

async function keepCurrentSetVisible() {
  // Long tables run underneath the logger while it is sticky, see the media query below.
  if (!window.matchMedia?.('(min-height: 35em)').matches) return
  await nextTick()
  const row = document.querySelector<HTMLElement>('.current-set')
  if (typeof row?.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' })
}
</script>

<template>
  <template v-if="located">
    <ScreenHeader :title="located.exercise.name">
      <button
        id="edit-exercise-btn"
        type="button"
        class="btn btn-quiet -mr-2 shrink-0 px-2"
        :aria-expanded="editingExercise"
        @click="editingExercise ? closeSettings('') : (editingExercise = true)"
      >
        Bearbeiten
      </button>
    </ScreenHeader>

    <div class="lg:mx-auto lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start lg:gap-10 lg:px-4">
      <section aria-label="Heutiges Training">
        <div class="screen pt-2 pb-4 lg:px-0">
          <StorageNotice />
          <div class="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
            <p class="min-w-0 break-words text-fg-subtle">{{ subtitle }}</p>
            <a
              v-if="guideUrl"
              :href="guideUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-11 items-center font-semibold text-accent-fg underline underline-offset-4"
            >
              Anleitung ansehen<span class="sr-only"> (öffnet einen neuen Tab)</span>
            </a>
          </div>

          <ExerciseSettings
            v-if="editingExercise"
            class="mt-1 mb-4"
            :category="located.category"
            :exercise="located.exercise"
            @close="closeSettings"
            @deleted="goBack"
          />

          <SetTable
            v-if="todaySets.length > 0 || previousSets.length > 0"
            v-model:editing-id="editingSetId"
            :exercise-id="exerciseId"
            :today-sets="todaySets"
            :previous-sets="previousSets"
            :record-ids="stats.earnedIds"
            @status="showStatus"
          />

          <RouterLink
            v-if="nextExercise"
            :to="{ name: 'exercise', params: { exerciseId: nextExercise.id } }"
            replace
            class="mt-2 flex min-h-12 items-center justify-between gap-2 rounded-lg font-semibold text-accent-fg hover:bg-surface-hover"
          >
            <span class="min-w-0 break-words">Weiter mit {{ nextExercise.name }}</span>
            <AppIcon name="right" />
          </RouterLink>
        </div>

        <SetLogger
          :class="{ 'logger-sticky': !editingSetId && !editingExercise }"
          class="lg:rounded-xl"
          :exercise="located.exercise"
          :today-sets="todaySets"
          :previous-sets="previousSets"
          @saved="keepCurrentSetVisible"
        />
      </section>

      <div v-if="located.exercise.history.length > 0" class="screen lg:px-0">
        <section class="pt-8 lg:pt-4" aria-labelledby="progress-heading">
          <h2 id="progress-heading" class="font-display text-2xl font-semibold">Fortschritt</h2>
          <dl class="mt-2 flex flex-wrap gap-x-8 gap-y-2">
            <div v-if="stats.records.heaviest">
              <dt class="text-fg-subtle">Schwerster Satz</dt>
              <dd class="text-lg font-semibold tabular-nums">
                {{ formatSet(stats.records.heaviest) }}
              </dd>
            </div>
            <div v-if="stats.records.bestEstimate">
              <dt class="text-fg-subtle">Geschätztes Maximum</dt>
              <dd class="text-lg font-semibold tabular-nums">
                {{ formatWeight(roundEstimate(stats.records.bestEstimate.estimate)) }} kg
              </dd>
            </div>
            <div v-if="stats.records.mostBodyweightReps">
              <dt class="text-fg-subtle">Meiste Wiederholungen ohne Zusatzgewicht</dt>
              <dd class="text-lg font-semibold tabular-nums">
                {{ stats.records.mostBodyweightReps.reps }}
              </dd>
            </div>
          </dl>
          <ProgressChart
            v-if="series.points.length >= 2"
            class="mt-4"
            chart-id="progress"
            :exercise-name="located.exercise.name"
            :metric="series.metric"
            :points="series.points"
          />
          <p v-else class="mt-3 text-fg-subtle">
            Ab dem zweiten Trainingstag siehst du hier deinen Verlauf als Kurve.
          </p>
        </section>

        <section v-if="history.earlier.length > 0" class="pt-8" aria-labelledby="history-heading">
          <h2 id="history-heading" class="mb-2 font-display text-2xl font-semibold" tabindex="-1">
            Frühere Trainings
          </h2>
          <SessionHistory
            v-model:editing-id="editingSetId"
            :exercise-id="exerciseId"
            :sessions="history.earlier"
            :record-ids="stats.earnedIds"
            :today="today"
            @status="showStatus"
          />
        </section>
      </div>
    </div>
    <p class="sr-only" aria-live="polite">{{ status }}</p>
  </template>

  <template v-else>
    <ScreenHeader title="Übung nicht gefunden" />
    <div class="screen pt-4">
      <StorageNotice />
      <p>Diese Übung gibt es auf diesem Gerät nicht. Vielleicht wurde sie gelöscht.</p>
      <button type="button" class="btn btn-primary mt-4" @click="goBack">Zum Trainingsplan</button>
    </div>
  </template>
</template>

<style scoped>
/* The logger stays in thumb reach while a long table scrolls behind it, if there is room. */
@media (min-height: 35em) {
  .logger-sticky {
    position: sticky;
    bottom: var(--timer-height);
    z-index: 20;
  }
}
</style>
