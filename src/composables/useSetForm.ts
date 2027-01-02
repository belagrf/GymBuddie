import { reactive } from 'vue'

import { focusById } from '@/composables/focus'
import { formatWeightInput } from '@/domain/format'
import { MAX_REPS, MAX_WEIGHT_KG } from '@/domain/gymData'
import type { SetValues } from '@/domain/nextSet'
import { parseRepsInput, parseWeightInput } from '@/domain/setInput'

const WEIGHT_MESSAGE = `Gib ein Gewicht von 0 bis ${MAX_WEIGHT_KG.toLocaleString('de-DE')} kg ein, z.\u00a0B. 42,5.`
const REPS_MESSAGE = `Gib ganze Wiederholungen von 1 bis ${MAX_REPS.toLocaleString('de-DE')} ein.`

export type SetField = 'weight' | 'reps'

/** The weight and repetitions of a set while they are being entered, with one message per field. */
export function useSetForm(ids: Record<SetField, string>) {
  const values = reactive({ weight: '', reps: '' })
  const errors = reactive({ weight: '', reps: '', form: '' })

  function fill(set: SetValues) {
    values.weight = formatWeightInput(set.weight)
    values.reps = String(set.reps)
    // A failed save changes the suggestion back, which fills the form again: its message in
    // errors.form has to stay until the next attempt.
    errors.weight = ''
    errors.reps = ''
  }

  /** Raises or lowers a field by a step; anything unreadable counts as zero. */
  function step(field: SetField, by: number) {
    if (field === 'weight') {
      const next = Math.round(((parseWeightInput(values.weight) ?? 0) + by) * 1_000) / 1_000
      values.weight = formatWeightInput(Math.min(MAX_WEIGHT_KG, Math.max(0, next)))
    } else {
      const next = (parseRepsInput(values.reps) ?? 0) + by
      values.reps = String(Math.min(MAX_REPS, Math.max(1, next)))
    }
    errors[field] = ''
  }

  /** The valid set, or null after pointing out what is wrong and focusing the first such field. */
  function validate(): SetValues | null {
    const weight = parseWeightInput(values.weight)
    const reps = parseRepsInput(values.reps)
    errors.form = ''
    errors.weight = weight === null ? WEIGHT_MESSAGE : ''
    errors.reps = reps === null ? REPS_MESSAGE : ''
    if (weight !== null && reps !== null) return { weight, reps }

    void focusById(weight === null ? ids.weight : ids.reps)
    return null
  }

  return { ids, values, errors, fill, step, validate }
}

export type SetForm = ReturnType<typeof useSetForm>
