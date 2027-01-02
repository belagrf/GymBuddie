<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import SetEditor from '@/components/SetEditor.vue'
import { focusById } from '@/composables/focus'
import { formatDateKey, formatRelativeDay, formatSet, formatSets } from '@/domain/format'
import type { WorkoutSession } from '@/domain/gymData'
import { setsInOrder } from '@/domain/sessions'
import { computed, ref } from 'vue'

const INITIAL_SESSIONS = 5
const SESSIONS_PER_PAGE = 10

const props = defineProps<{
  exerciseId: string
  /** Earlier training days, newest first. */
  sessions: WorkoutSession[]
  recordIds: Set<string>
  today: string
}>()

const emit = defineEmits<{ status: [message: string] }>()

const editingId = defineModel<string | null>('editingId', { required: true })

const visibleCount = ref(INITIAL_SESSIONS)
const openDate = ref<string | null>(null)

const visibleSessions = computed(() =>
  props.sessions.slice(0, visibleCount.value).map((session) => ({
    date: session.date,
    sets: setsInOrder(session),
    hasRecord: session.sets.some((set) => props.recordIds.has(set.id)),
  })),
)
const hiddenCount = computed(() => Math.max(0, props.sessions.length - visibleCount.value))

function toggleSession(date: string) {
  editingId.value = null
  openDate.value = openDate.value === date ? null : date
}

function showMore() {
  const firstNew = props.sessions[visibleCount.value]
  visibleCount.value += SESSIONS_PER_PAGE
  if (firstNew) void focusById(`session-${firstNew.date}`)
}

function closeEditor(setId: string, date: string, status: string) {
  editingId.value = null
  emit('status', status)
  void focusById(`set-${setId}`, `session-${date}`, 'history-heading')
}
</script>

<template>
  <ol>
    <li v-for="session in visibleSessions" :key="session.date" class="border-t-2 border-line">
      <button
        :id="`session-${session.date}`"
        type="button"
        class="-mx-2 flex min-h-16 w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface"
        :aria-expanded="openDate === session.date"
        @click="toggleSession(session.date)"
      >
        <span class="min-w-0 flex-1">
          <span class="flex items-center gap-2 text-lg leading-6 font-bold">
            <span class="min-w-0">{{ formatSets(session.sets) }}</span>
            <template v-if="session.hasRecord">
              <AppIcon name="trophy" class="fill-day [stroke-width:1.5]" />
              <span class="sr-only">mit Rekord</span>
            </template>
          </span>
          <span class="block text-fg-subtle">
            {{ formatDateKey(session.date) }}
            <template v-if="!formatRelativeDay(session.date, today).startsWith('am ')">
              ({{ formatRelativeDay(session.date, today) }})
            </template>
          </span>
        </span>
        <AppIcon
          name="down"
          class="text-fg-subtle transition-transform"
          :class="{ 'rotate-180': openDate === session.date }"
        />
      </button>

      <ol v-if="openDate === session.date" class="pb-3">
        <li v-for="(set, index) in session.sets" :key="set.id">
          <SetEditor
            v-if="editingId === set.id"
            class="my-3"
            :exercise-id="exerciseId"
            :set="set"
            :label="`Satz ${index + 1} vom ${formatDateKey(session.date)}`"
            @close="closeEditor(set.id, session.date, $event)"
            @deleted="closeEditor(set.id, session.date, $event)"
          />
          <button
            v-else
            :id="`set-${set.id}`"
            type="button"
            class="flex min-h-12 w-full items-center gap-3 rounded-full px-4 text-left hover:bg-surface"
            :aria-label="`Satz ${index + 1}: ${formatSet(set)} vom ${formatDateKey(session.date)} ändern${recordIds.has(set.id) ? ' (Rekord)' : ''}`"
            @click="editingId = set.id"
          >
            <!-- The space keeps number and weight apart when the text is read out. -->
            <span class="w-14 text-fg-subtle">{{ `Satz ${index + 1} ` }}</span>
            <span class="flex flex-1 items-center gap-2 font-bold">
              {{ formatSet(set) }}
              <AppIcon
                v-if="recordIds.has(set.id)"
                name="trophy"
                class="fill-day [stroke-width:1.5]"
              />
            </span>
            <AppIcon name="pencil" class="text-fg-subtle" />
          </button>
        </li>
      </ol>
    </li>
  </ol>
  <button
    v-if="hiddenCount > 0"
    type="button"
    class="btn btn-secondary mt-3 w-full"
    @click="showMore"
  >
    Ältere Einheiten anzeigen ({{ hiddenCount }} weitere)
  </button>
</template>
