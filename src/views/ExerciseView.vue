<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import BackLink from '@/components/BackLink.vue'
import ExerciseSettings from '@/components/ExerciseSettings.vue'
import ProgressChart from '@/components/ProgressChart.vue'
import ScreenHeader from '@/components/ScreenHeader.vue'
import SessionHistory from '@/components/SessionHistory.vue'
import SetEditor from '@/components/SetEditor.vue'
import SetLogger from '@/components/SetLogger.vue'
import SetTiles from '@/components/SetTiles.vue'
import StorageNotice from '@/components/StorageNotice.vue'
import { focusById } from '@/composables/focus'
import { useBackNavigation } from '@/composables/useBackNavigation'
import { useDocumentTitle } from '@/composables/useDocumentTitle'
import { useToday } from '@/composables/useToday'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { dayStyle } from '@/domain/colors'
import { formatRelativeDay, formatSet, formatWeight } from '@/domain/format'
import { normalizeVideoUrl } from '@/domain/gymData'
import { exerciseProgress, nextExercise } from '@/domain/overview'
import { setsInOrder, splitHistory } from '@/domain/sessions'
import { progressSeries, recordStats, roundEstimate } from '@/domain/stats'
import { useGymStore } from '@/stores/gymStore'
import { computed, ref, watch } from 'vue'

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

const lastTime = computed(() => {
  const last = history.value.earlier[0]
  return last ? `Zuletzt ${formatRelativeDay(last.date, today.value)}` : 'Zum ersten Mal'
})

/** The exercises of the day as segments, so it is clear how much is still to come. */
const segments = computed(() =>
  (located.value?.category.exercises ?? []).map((exercise) => ({
    id: exercise.id,
    current: exercise.id === props.exerciseId,
    complete: exerciseProgress(exercise, today.value).complete,
  })),
)
const position = computed(() => segments.value.findIndex(({ current }) => current) + 1)

const complete = computed(
  () => located.value && exerciseProgress(located.value.exercise, today.value).complete,
)
const next = computed(() =>
  located.value
    ? nextExercise(located.value.category, today.value, located.value.exercise.id)
    : undefined,
)

const editingExercise = ref(false)
const editingSetId = ref<string | null>(null)
const editedTodaySet = computed(() => todaySets.value.find(({ id }) => id === editingSetId.value))

useDocumentTitle(() => located.value?.exercise.name ?? 'Übung nicht gefunden')

// The set can also disappear through "Rückgängig" or another tab, without its editor closing.
watch(
  () => located.value?.exercise.history,
  (sessions) => {
    const exists = sessions?.some(({ sets }) => sets.some((set) => set.id === editingSetId.value))
    if (!exists) editingSetId.value = null
  },
  { deep: true },
)

function toggleSettings() {
  if (editingExercise.value) {
    closeSettings('')
    return
  }
  editingSetId.value = null
  editingExercise.value = true
}

function closeSettings(message: string) {
  editingExercise.value = false
  if (message) showStatus(message)
  void focusById('edit-exercise-btn')
}

function closeSetEditor(message: string) {
  // After a deletion the set itself is gone already, so only its ID is safe to use.
  const setId = editingSetId.value
  editingSetId.value = null
  showStatus(message)
  void focusById(`set-${setId}`, 'save-set')
}
</script>

<template>
  <div v-if="located" :style="dayStyle(located.category.color)">
    <header class="head on-day">
      <div class="screen max-w-2xl pb-5">
        <div class="flex min-h-14 items-center gap-3">
          <BackLink />
          <div class="flex min-w-0 flex-1 gap-1.5">
            <span class="sr-only">
              Übung {{ position }} von {{ segments.length }} in {{ located.category.name }}
            </span>
            <span
              v-for="segment in segments"
              :key="segment.id"
              class="h-2 min-w-0 flex-1 rounded-full"
              :class="[
                segment.complete ? 'bg-black' : segment.current ? 'bg-black/50' : 'bg-black/20',
              ]"
              aria-hidden="true"
            />
          </div>
          <button
            id="edit-exercise-btn"
            type="button"
            class="-mr-3 inline-flex size-12 shrink-0 items-center justify-center rounded-full hover:bg-surface-hover"
            aria-label="Bearbeiten"
            :aria-expanded="editingExercise"
            @click="toggleSettings"
          >
            <AppIcon name="pencil" class="size-6" />
          </button>
        </div>

        <h1
          id="screen-title"
          class="title display break-words hyphens-auto"
          :class="{ 'title-long': located.exercise.name.length > 16 }"
          tabindex="-1"
        >
          {{ located.exercise.name }}
        </h1>
        <div class="flex min-h-11 flex-wrap items-center justify-between gap-x-4 font-semibold">
          <p>{{ lastTime }}</p>
          <a
            v-if="guideUrl"
            :href="guideUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center underline decoration-2 underline-offset-4"
          >
            Anleitung<span class="sr-only"> ansehen (öffnet einen neuen Tab)</span>
          </a>
        </div>

        <SetTiles
          v-model:editing-id="editingSetId"
          class="-mx-5 px-5"
          :today-sets="todaySets"
          :previous-sets="previousSets"
          :record-ids="stats.earnedIds"
        />

        <template v-if="complete && !editingExercise">
          <RouterLink
            v-if="next"
            :to="{ name: 'exercise', params: { exerciseId: next.id } }"
            replace
            class="btn btn-primary mt-3 min-h-14 w-full text-lg"
          >
            <span class="line-clamp-2 min-w-0">Weiter mit {{ next.name }}</span>
            <AppIcon name="right" class="[stroke-width:2.5]" />
          </RouterLink>
          <button
            v-else
            type="button"
            class="btn btn-primary mt-3 min-h-14 w-full text-lg"
            @click="goBack"
          >
            {{ located.category.name }} geschafft
            <AppIcon name="check" class="[stroke-width:3]" />
          </button>
        </template>
      </div>
    </header>

    <div class="screen max-w-2xl">
      <StorageNotice />
      <ExerciseSettings
        v-if="editingExercise"
        class="mt-5"
        :category="located.category"
        :exercise="located.exercise"
        @close="closeSettings"
        @deleted="goBack"
      />
      <SetEditor
        v-if="editedTodaySet"
        :key="editedTodaySet.id"
        class="pt-5"
        :exercise-id="exerciseId"
        :set="editedTodaySet"
        :label="`Satz ${todaySets.indexOf(editedTodaySet) + 1} von heute`"
        @close="closeSetEditor"
        @deleted="closeSetEditor"
      />
      <SetLogger
        v-show="!editedTodaySet && !editingExercise"
        :exercise="located.exercise"
        :today-sets="todaySets"
        :previous-sets="previousSets"
      />

      <template v-if="located.exercise.history.length > 0">
        <section class="pt-10" aria-labelledby="progress-heading">
          <h2 id="progress-heading" class="display text-2xl">Fortschritt</h2>
          <dl class="mt-4 flex flex-wrap gap-2">
            <div
              v-if="stats.records.heaviest"
              class="panel flex flex-1 flex-col-reverse justify-end px-5 py-4"
            >
              <dt class="text-sm leading-tight font-semibold text-fg-subtle">Schwerster Satz</dt>
              <dd class="text-2xl font-extrabold whitespace-nowrap">
                {{ formatSet(stats.records.heaviest) }}
              </dd>
            </div>
            <div
              v-if="stats.records.bestEstimate"
              class="panel flex flex-1 flex-col-reverse justify-end px-5 py-4"
            >
              <dt class="text-sm leading-tight font-semibold text-fg-subtle">
                Geschätztes Maximum
              </dt>
              <dd class="text-2xl font-extrabold whitespace-nowrap">
                {{ formatWeight(roundEstimate(stats.records.bestEstimate.estimate)) }} kg
              </dd>
            </div>
            <div
              v-if="stats.records.mostBodyweightReps"
              class="panel flex flex-1 flex-col-reverse justify-end px-5 py-4"
            >
              <dt class="text-sm leading-tight font-semibold text-fg-subtle">
                Meiste Wiederholungen ohne Zusatzgewicht
              </dt>
              <dd class="text-2xl font-extrabold">
                {{ stats.records.mostBodyweightReps.reps }}
              </dd>
            </div>
          </dl>
          <ProgressChart
            v-if="series.points.length >= 2"
            class="mt-6"
            chart-id="progress"
            :exercise-name="located.exercise.name"
            :metric="series.metric"
            :points="series.points"
          />
          <p v-else class="mt-4 text-fg-subtle">
            Ab dem zweiten Trainingstag siehst du hier deinen Verlauf als Kurve.
          </p>
        </section>

        <section
          v-if="history.earlier.length > 0"
          class="pt-8 pb-[calc(env(safe-area-inset-bottom)+2rem)]"
          aria-labelledby="history-heading"
        >
          <h2 id="history-heading" class="display mb-3 text-2xl" tabindex="-1">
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
      </template>
    </div>
    <p class="sr-only" aria-live="polite">{{ status }}</p>
  </div>

  <div v-else>
    <ScreenHeader title="Übung nicht gefunden" />
    <div class="screen max-w-2xl pt-2">
      <StorageNotice />
      <p>Diese Übung gibt es auf diesem Gerät nicht. Vielleicht wurde sie gelöscht.</p>
      <button type="button" class="btn btn-primary mt-5" @click="goBack">Zum Trainingsplan</button>
    </div>
  </div>
</template>

<style scoped>
.head {
  border-radius: 0 0 1.875rem 1.875rem;
  padding-top: env(safe-area-inset-top);
  view-transition-name: day;
}

.title {
  font-size: 2.125rem;
}

.title-long {
  font-size: 1.75rem;
}

@media (max-height: 46rem) {
  .title {
    font-size: 1.75rem;
  }

  .title-long {
    font-size: 1.5rem;
  }
}
</style>
