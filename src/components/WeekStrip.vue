<script setup lang="ts">
import { dayStyle } from '@/domain/colors'
import type { WeekDay } from '@/domain/overview'

defineProps<{ days: WeekDay[] }>()

function describe({ weekday, category, isToday }: WeekDay) {
  return `${weekday}${isToday ? ' (heute)' : ''}: ${category?.name ?? 'kein Training'}`
}
</script>

<template>
  <ol class="grid grid-cols-7 text-center" aria-label="Diese Woche">
    <li v-for="day in days" :key="day.date">
      <span class="sr-only">{{ describe(day) }}</span>
      <span class="weekday block font-semibold text-fg-subtle" aria-hidden="true">
        {{ day.weekday }}
      </span>
      <span
        class="day mx-auto mt-1.5 flex aspect-square w-[82%] max-w-11 items-center justify-center rounded-full font-bold"
        :class="[
          day.category ? 'bg-day text-black' : 'bg-surface text-fg-subtle',
          { 'ring-3 ring-fg ring-offset-2 ring-offset-page': day.isToday },
        ]"
        :style="day.category && dayStyle(day.category.color)"
        aria-hidden="true"
      >
        {{ day.dayOfMonth }}
      </span>
    </li>
  </ol>
</template>

<style scoped>
/* Seven days share the width, so the text may only grow as far as its circle does. */
.weekday {
  font-size: min(0.875rem, 4.2vw);
}

.day {
  font-size: min(1rem, 4.2vw);
}
</style>
