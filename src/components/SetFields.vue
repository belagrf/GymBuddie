<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'
import { focusById } from '@/composables/focus'
import type { SetField, SetForm } from '@/composables/useSetForm'
import { useTransientMessage } from '@/composables/useTransientMessage'
import { formatWeight } from '@/domain/format'
import { useSettingsStore } from '@/stores/settingsStore'
import { computed } from 'vue'

const props = defineProps<{ form: SetForm }>()
const emit = defineEmits<{ edited: [] }>()

const settingsStore = useSettingsStore()
const { message: spokenValue, show: speakValue } = useTransientMessage(2_000)

const fields = computed(() => {
  const weightStep = settingsStore.settings.weightStep
  return [
    {
      name: 'weight',
      label: 'Gewicht (kg)',
      unit: 'kg',
      inputmode: 'decimal',
      enterkeyhint: 'next',
      step: weightStep,
      less: `Gewicht um ${formatWeight(weightStep)} kg verringern`,
      more: `Gewicht um ${formatWeight(weightStep)} kg erhöhen`,
    },
    {
      name: 'reps',
      label: 'Wiederholungen',
      unit: 'Wdh.',
      inputmode: 'numeric',
      enterkeyhint: 'done',
      step: 1,
      less: 'Eine Wiederholung weniger',
      more: 'Eine Wiederholung mehr',
    },
  ] as const
})

function step(field: SetField, by: number) {
  const { form } = props
  form.step(field, by)
  emit('edited')
  speakValue(field === 'weight' ? `${form.values.weight} kg` : `${form.values.reps} Wiederholungen`)
}

function handleInput(field: SetField, event: Event) {
  const { form } = props
  form.values[field] = (event.target as HTMLInputElement).value
  form.errors[field] = ''
  emit('edited')
}

function handleEnter(field: SetField, event: KeyboardEvent) {
  if (field !== 'weight') return
  event.preventDefault()
  void focusById(props.form.ids.reps)
}

/** The field is as wide as its digits, so the unit stays right behind the number. */
function fieldWidth(value: string) {
  return {
    width: `${Math.max(1, value.replace(',', '').length) + (value.includes(',') ? 0.6 : 0.15)}ch`,
  }
}
</script>

<template>
  <div class="space-y-2">
    <div v-for="field in fields" :key="field.name">
      <div class="stepper">
        <button
          type="button"
          class="step btn btn-secondary"
          :aria-label="field.less"
          @click="step(field.name, -field.step)"
        >
          <AppIcon name="minus" class="size-7 [stroke-width:2.5]" />
        </button>
        <!-- The whole middle is the label, so a tap anywhere on the number starts typing. -->
        <label
          :for="form.ids[field.name]"
          class="value flex min-w-0 cursor-text items-baseline justify-center gap-1.5"
        >
          <span class="sr-only">{{ field.label }}</span>
          <input
            :id="form.ids[field.name]"
            :value="form.values[field.name]"
            type="text"
            :inputmode="field.inputmode"
            :enterkeyhint="field.enterkeyhint"
            autocomplete="off"
            placeholder="0"
            class="display number max-w-full min-w-0 rounded-lg bg-transparent text-right"
            :class="{ 'number-long': form.values[field.name].length > 5 }"
            :style="fieldWidth(form.values[field.name])"
            :aria-invalid="Boolean(form.errors[field.name])"
            :aria-describedby="
              form.errors[field.name] ? `${form.ids[field.name]}-error` : undefined
            "
            @focus="($event.target as HTMLInputElement).select()"
            @input="handleInput(field.name, $event)"
            @keydown.enter="handleEnter(field.name, $event)"
          />
          <span class="text-lg font-bold text-fg-subtle" aria-hidden="true">{{ field.unit }}</span>
        </label>
        <button
          type="button"
          class="step btn btn-secondary"
          :aria-label="field.more"
          @click="step(field.name, field.step)"
        >
          <AppIcon name="plus" class="size-7 [stroke-width:2.5]" />
        </button>
      </div>
      <p
        v-if="form.errors[field.name]"
        :id="`${form.ids[field.name]}-error`"
        class="field-error text-center"
      >
        {{ form.errors[field.name] }}
      </p>
    </div>
    <p class="sr-only" aria-live="polite">{{ spokenValue }}</p>
  </div>
</template>

<style scoped>
.stepper {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
}

.step {
  width: 4.75rem;
  height: 4.5rem;
  padding: 0;
  border-radius: 1.5rem;
}

.number {
  font-size: 3.75rem;
  line-height: 4.5rem;
}

.number-long {
  font-size: 2.5rem;
}

/* The exact width where the browser can measure it; the estimate in the template otherwise. */
@supports (field-sizing: content) {
  .number {
    field-sizing: content;
    width: auto !important;
    min-width: 1ch;
  }
}

/* Small phones: everything up to the save button still fits without scrolling. */
@media (max-height: 46rem) {
  .step {
    height: 3.75rem;
  }

  .number {
    font-size: 3rem;
    line-height: 3.75rem;
  }

  .number-long {
    font-size: 2.25rem;
  }
}

@media (max-height: 38rem) {
  .step {
    height: 3.25rem;
    border-radius: 1.25rem;
  }

  .number {
    line-height: 3.25rem;
  }
}

/* Very large text: the number gets a line of its own above its two buttons. */
@media (max-width: 15em) {
  .stepper {
    grid-template-columns: 1fr 1fr;
  }

  .value {
    grid-column: 1 / -1;
    grid-row: 1;
  }

  .step {
    width: 100%;
    height: 3rem;
  }
}
</style>
