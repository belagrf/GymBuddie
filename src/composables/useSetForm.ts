import { reactive } from 'vue'

import { focusById } from '@/composables/focus'
import { formatWeightInput } from '@/domain/format'
import { MAX_REPS, MAX_WEIGHT_KG } from '@/domain/gymData'
import type { SetValues } from '@/domain/nextSet'
import { parseRepsInput, parseWeightInput } from '@/domain/setInput'

const WEIGHT_MESSAGE = `Gib ein Gewicht von 0 bis ${MAX_WEIGHT_KG.toLocaleString('de-DE')} kg ein, z.\u00a0B. 42,5.`
const REPS_MESSAGE = `Gib ganze Wiederholungen von 1 bis ${MAX_REPS.toLocaleString('de-DE')} ein.`

/** The typed weight and repetitions of a set, with one message per field. */
export function useSetForm(ids: { weight: string; reps: string }) {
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

  return { values, errors, fill, validate }
}
