<script setup lang="ts">
import { CATEGORY_COLORS, COLOR_VALUES, dayStyle, type CategoryColor } from '@/domain/colors'

/** Keeps the radio buttons of several pickers apart. */
defineProps<{ name: string }>()

const color = defineModel<CategoryColor | undefined>({ required: true })
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="field-label">Farbe</legend>
    <div class="grid grid-cols-[repeat(6,minmax(0,3rem))] gap-2">
      <label
        v-for="option in CATEGORY_COLORS"
        :key="option"
        class="color aspect-square cursor-pointer rounded-full"
        :style="dayStyle(option)"
      >
        <input
          v-model="color"
          type="radio"
          class="absolute inset-0 size-full cursor-pointer appearance-none rounded-full outline-none"
          :name="name"
          :value="option"
        />
        <span class="sr-only">{{ COLOR_VALUES[option].label }}</span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.color {
  position: relative;
  background: var(--day);
  forced-color-adjust: none;
}

/* A dot in the middle marks the choice, independent of the color itself. */
.color:has(:checked)::after {
  content: '';
  position: absolute;
  inset: 29%;
  border-radius: 999px;
  background: #000;
  pointer-events: none;
}

.color:has(:focus-visible) {
  outline: 3px solid var(--gb-focus);
  outline-offset: 2px;
}
</style>
