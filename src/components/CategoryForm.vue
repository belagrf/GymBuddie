<script setup lang="ts">
import { focusById } from '@/composables/focus'
import { MAX_NAME_LENGTH } from '@/domain/gymData'
import { ref } from 'vue'

const props = defineProps<{
  formId: string
  label: string
  submitLabel: string
  initialName?: string
  /** Shows "Abbrechen"; the very first category has nothing to go back to. */
  cancelable?: boolean
  /** Moves focus into the field when the form opens. */
  focusOnOpen?: boolean
  /** Saves the name and returns an error message, or an empty string on success. */
  save: (name: string) => string
}>()

const emit = defineEmits<{ cancel: [] }>()

const name = ref(props.initialName ?? '')
const error = ref('')

if (props.focusOnOpen) void focusById(props.formId)

function submit() {
  const trimmed = name.value.trim()
  error.value = trimmed ? props.save(trimmed) : 'Gib einen Namen für die Kategorie ein.'
  if (error.value) void focusById(props.formId)
}
</script>

<template>
  <form novalidate @submit.prevent="submit" @keydown.esc="cancelable && emit('cancel')">
    <label :for="formId" class="field-label">{{ label }}</label>
    <input
      :id="formId"
      v-model="name"
      type="text"
      autocomplete="off"
      :maxlength="MAX_NAME_LENGTH"
      class="field"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error ? `${formId}-error` : undefined"
    />
    <p v-if="error" :id="`${formId}-error`" class="field-error" role="alert">{{ error }}</p>
    <slot />
    <div class="mt-3 flex flex-wrap gap-2">
      <button type="submit" class="btn btn-primary">{{ submitLabel }}</button>
      <button v-if="cancelable" type="button" class="btn btn-secondary" @click="emit('cancel')">
        Abbrechen
      </button>
    </div>
  </form>
</template>
