<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { formatWeight } from '@/domain/format'
import type { SetEntry } from '@/domain/gymData'
import { computed, nextTick, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  /** Both in workout order. */
  todaySets: SetEntry[]
  previousSets: SetEntry[]
  recordIds: Set<string>
}>()

/** The set being changed, shared with the history so only one editor is open. */
const editingId = defineModel<string | null>('editingId', { required: true })

const list = ref<HTMLElement | null>(null)

const tiles = computed(() => {
  // Without an example from last time, the set that is up next gets a tile of its own.
  const count =
    props.previousSets.length > 0
      ? Math.max(props.todaySets.length, props.previousSets.length)
      : props.todaySets.length + 1
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    today: props.todaySets[index],
    previous: props.previousSets[index],
    current: index === props.todaySets.length,
    // The set up next, or the newest one once there are more than last time.
    inView: index === Math.min(props.todaySets.length, count - 1),
  }))
})

function signed(value: number) {
  return `${value > 0 ? '+' : '−'}${formatWeight(Math.abs(value))}`
}

/** What changed since last time: the weight if it did, otherwise the repetitions. */
function comparison(today: SetEntry, previous: SetEntry | undefined) {
  if (!previous) return 'neu dazu'
  if (today.weight !== previous.weight) return `${signed(today.weight - previous.weight)} kg`
  if (today.reps !== previous.reps) return `${signed(today.reps - previous.reps)} Wdh.`
  return 'wie zuletzt'
}

async function showCurrent() {
  await nextTick()
  const row = list.value
  const tile = row?.querySelector<HTMLElement>('[data-in-view]')
  if (!row || !tile) return
  // Only sideways: the page itself must not move while sets are being saved.
  const end = tile.offsetLeft + tile.offsetWidth + 20
  if (end > row.scrollLeft + row.clientWidth) row.scrollLeft = end - row.clientWidth
}

onMounted(showCurrent)
watch(() => props.todaySets.length, showCurrent)
</script>

<template>
  <ol ref="list" class="tiles" aria-label="Sätze von heute">
    <li v-for="tile in tiles" :key="tile.number" :data-in-view="tile.inView || undefined">
      <button
        v-if="tile.today"
        :id="`set-${tile.today.id}`"
        type="button"
        class="tile bg-black text-white"
        :class="{ 'tile-editing': editingId === tile.today.id }"
        :aria-expanded="editingId === tile.today.id"
        @click="editingId = editingId === tile.today.id ? null : tile.today.id"
      >
        <span class="sr-only">Satz {{ tile.number }}: </span>
        <span class="tile-value">
          <template v-if="tile.today.weight > 0"
            >{{ formatWeight(tile.today.weight) }}<span class="sr-only"> kg</span> ×
            {{ tile.today.reps }}</template
          >
          <template v-else>{{ tile.today.reps }} Wdh.</template>
        </span>
        <span class="tile-note flex items-center gap-1 text-day">
          <template v-if="recordIds.has(tile.today.id)">
            <AppIcon name="trophy" class="size-4 [stroke-width:2.5]" />Rekord
          </template>
          <template v-else>{{ comparison(tile.today, tile.previous) }}</template>
        </span>
        <span class="sr-only"> von heute ändern</span>
      </button>

      <div v-else class="tile" :class="tile.current ? 'bg-white' : 'bg-black/10'">
        <span class="sr-only"
          >Satz {{ tile.number }}{{ tile.current ? ', jetzt dran' : '' }}:
        </span>
        <template v-if="tile.previous">
          <span class="tile-value">
            <template v-if="tile.previous.weight > 0"
              >{{ formatWeight(tile.previous.weight) }}<span class="sr-only"> kg</span> ×
              {{ tile.previous.reps }}</template
            >
            <template v-else>{{ tile.previous.reps }} Wdh.</template>
          </span>
          <span class="tile-note text-fg-subtle">zuletzt</span>
        </template>
        <template v-else>
          <span class="tile-value" aria-hidden="true">Satz {{ tile.number }}</span>
          <span class="tile-note text-fg-subtle">jetzt</span>
        </template>
      </div>
    </li>
  </ol>
</template>

<style scoped>
/* Three sets share the width; more of them scroll sideways. */
.tiles {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  position: relative;
  scrollbar-width: none;
}

.tiles > li {
  flex: 1 0 calc((100% - 1rem) / 3);
  min-width: 5.5rem;
}

.tile {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 4.25rem;
  flex-direction: column;
  justify-content: center;
  border-radius: 1.125rem;
  padding: 0.5rem 0.75rem;
  text-align: left;
}

.tile:is(button):focus-visible {
  outline-offset: -5px;
  outline-color: var(--day);
}

.tile-editing {
  box-shadow: inset 0 0 0 4px #fff;
}

.tile-value {
  font-size: 1.1875rem;
  font-weight: 800;
  line-height: 1.5rem;
  white-space: nowrap;
}

.tile-note {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25rem;
  white-space: nowrap;
}

@media (max-width: 23rem) {
  .tile {
    padding-inline: 0.5rem;
  }

  .tile-value {
    font-size: 1rem;
  }
}
</style>
