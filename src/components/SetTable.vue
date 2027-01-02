<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import SetEditor from '@/components/SetEditor.vue'
import { focusById } from '@/composables/focus'
import { formatSet } from '@/domain/format'
import type { SetEntry } from '@/domain/gymData'
import { computed } from 'vue'

const props = defineProps<{
  exerciseId: string
  /** Both in workout order. */
  todaySets: SetEntry[]
  previousSets: SetEntry[]
  recordIds: Set<string>
}>()

const emit = defineEmits<{ status: [message: string] }>()

/** The set being changed, shared with the history so only one editor is open. */
const editingId = defineModel<string | null>('editingId', { required: true })

const rows = computed(() => {
  const count = Math.max(props.todaySets.length, props.previousSets.length)
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    previous: props.previousSets[index],
    today: props.todaySets[index],
    next: index === props.todaySets.length,
    // The row to keep in view: the next set, or the newest one beyond last time's sets.
    current: index === Math.min(props.todaySets.length, count - 1),
  }))
})

function closeEditor(setId: string, status: string) {
  editingId.value = null
  emit('status', status)
  void focusById(`set-${setId}`, 'save-set')
}
</script>

<template>
  <table class="w-full text-left text-lg tabular-nums">
    <caption class="sr-only">
      Sätze von heute
      {{
        previousSets.length > 0 ? 'neben denen vom letzten Mal' : ''
      }}
    </caption>
    <thead class="text-base text-fg-subtle">
      <tr class="border-b border-line">
        <th scope="col" class="w-14 py-1.5 font-normal">Satz</th>
        <th v-if="previousSets.length > 0" scope="col" class="w-2/5 py-1.5 font-normal">
          Letztes Mal
        </th>
        <th scope="col" class="py-1.5 font-normal">Heute</th>
      </tr>
    </thead>
    <tbody>
      <template v-for="row in rows" :key="row.number">
        <tr
          class="scroll-mb-[calc(var(--timer-height)+21rem)] border-b border-line"
          :class="{ 'current-set': row.current }"
        >
          <th scope="row" class="h-11 font-normal text-fg-subtle">{{ row.number }}</th>
          <td v-if="previousSets.length > 0" class="text-fg-subtle">
            {{ row.previous ? formatSet(row.previous) : '–' }}
          </td>
          <td>
            <button
              v-if="row.today"
              :id="`set-${row.today.id}`"
              type="button"
              class="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-left font-semibold hover:bg-surface-hover"
              :aria-expanded="editingId === row.today.id"
              :aria-label="`Satz ${row.number}: ${formatSet(row.today)} von heute ändern${recordIds.has(row.today.id) ? ' (Rekord)' : ''}`"
              @click="editingId = editingId === row.today.id ? null : row.today.id"
            >
              {{ formatSet(row.today) }}
              <AppIcon
                v-if="recordIds.has(row.today.id)"
                name="trophy"
                class="fill-record text-record-fg"
              />
            </button>
            <span v-else-if="row.next" class="font-semibold text-accent-fg">Jetzt</span>
          </td>
        </tr>
        <tr v-if="row.today && editingId === row.today.id" class="border-b border-line">
          <td :colspan="previousSets.length > 0 ? 3 : 2" class="py-2 text-base">
            <SetEditor
              :exercise-id="exerciseId"
              :set="row.today"
              :label="`Satz ${row.number} von heute`"
              @close="closeEditor(row.today.id, $event)"
              @deleted="closeEditor(row.today.id, $event)"
            />
          </td>
        </tr>
      </template>
    </tbody>
  </table>
</template>
