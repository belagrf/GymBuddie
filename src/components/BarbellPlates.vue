<script setup lang="ts">
import { platesPerSide, type Plate } from '@/domain/barbell'
import { formatWeight } from '@/domain/format'
import { parseWeightInput } from '@/domain/setInput'
import { computed } from 'vue'

const props = defineProps<{
  /** The weight as typed. */
  weight: string
  /** Weight of the bar itself. */
  bar: number
}>()

// The colors and proportions of competition plates.
const LOOK: Record<Plate, { height: number; width: number; class: string }> = {
  25: { height: 100, width: 28, class: 'bg-[#e0263c]' },
  20: { height: 100, width: 25, class: 'bg-[#2366e8]' },
  15: { height: 88, width: 22, class: 'bg-[#ffc400]' },
  10: { height: 74, width: 19, class: 'bg-[#1fa85c]' },
  5: { height: 56, width: 16, class: 'plate-edge bg-white' },
  2.5: { height: 46, width: 13, class: 'plate-edge bg-[#26262b]' },
  1.25: { height: 38, width: 10, class: 'bg-[#9c9ca8]' },
}

const total = computed(() => parseWeightInput(props.weight))
const plates = computed(() => (total.value === null ? null : platesPerSide(total.value, props.bar)))

/** Keyed by position among equal plates, so adding one only animates the new one. */
const keyed = computed(() => {
  const seen = new Map<Plate, number>()
  return (plates.value ?? []).map((plate) => {
    const count = (seen.get(plate) ?? 0) + 1
    seen.set(plate, count)
    return { key: `${plate}-${count}`, ...LOOK[plate] }
  })
})

/** Many plates get slimmer instead of running off the bar. */
const squeeze = computed(() => {
  const width = keyed.value.reduce((sum, plate) => sum + plate.width + 2, 0)
  return Math.min(1, 118 / Math.max(1, width))
})

const text = computed(() => {
  // Nothing to say while the field is empty or half typed; the form reports real mistakes.
  if (total.value === null) return ''
  if (total.value < props.bar) return `Leichter als die Stange (${formatWeight(props.bar)} kg)`
  if (plates.value === null) return 'Mit diesen Scheiben nicht genau steckbar'
  if (plates.value.length === 0) return 'Nur die Stange'
  return `Pro Seite ${plates.value.map(formatWeight).join(' + ')} kg`
})
</script>

<template>
  <div class="barbell">
    <div class="bar" aria-hidden="true">
      <div class="grip bg-line-strong" />
      <template v-for="side in ['left', 'right']" :key="side">
        <div class="sleeve bg-line-strong" :class="side" />
        <div class="collar bg-fg-subtle" :class="side" />
        <TransitionGroup tag="div" name="plate" class="plates" :class="side">
          <div
            v-for="plate in keyed"
            :key="plate.key"
            class="plate"
            :class="plate.class"
            :style="{ height: `${plate.height}%`, width: `${plate.width * squeeze}px` }"
          />
        </TransitionGroup>
      </template>
    </div>
    <p class="mt-1 min-h-5 text-center text-sm font-semibold text-fg-subtle">{{ text }}</p>
  </div>
</template>

<style scoped>
.bar {
  position: relative;
  height: 5.5rem;
  overflow: hidden;
}

.grip {
  position: absolute;
  inset: calc(50% - 3px) 20%;
  height: 6px;
}

.sleeve {
  position: absolute;
  top: calc(50% - 7px);
  width: calc(50% - 50px);
  height: 14px;
  border-radius: 4px;
}

.sleeve.left {
  left: 0;
}

.sleeve.right {
  right: 0;
}

/* The sleeves start left and right of the grip; plates go on from there. */
.collar {
  position: absolute;
  top: calc(50% - 14px);
  width: 9px;
  height: 28px;
  border-radius: 3px;
}

.collar.left {
  right: calc(50% + 46px);
}

.collar.right {
  left: calc(50% + 46px);
}

.plates {
  position: absolute;
  inset-block: 0;
  display: flex;
  align-items: center;
  gap: 2px;
}

.plates.left {
  right: calc(50% + 55px);
  flex-direction: row-reverse;
}

.plates.right {
  left: calc(50% + 55px);
}

.plate {
  flex: none;
  border-radius: 6px;
}

.plate-edge {
  box-shadow: inset 0 0 0 1.5px var(--gb-line-strong);
}

.plate-enter-active,
.plate-leave-active {
  transition:
    translate 260ms cubic-bezier(0.3, 1.4, 0.5, 1),
    opacity 160ms;
}

.plate-leave-active {
  position: absolute;
  visibility: hidden;
}

.plate-enter-from {
  opacity: 0;
}

.left .plate-enter-from {
  translate: -48px;
}

.right .plate-enter-from {
  translate: 48px;
}

@media (max-height: 46rem) {
  .bar {
    height: 3.75rem;
  }
}

/* No room for a picture on very small screens; the plates are still listed. */
@media (max-height: 38rem) {
  .bar {
    display: none;
  }
}
</style>
