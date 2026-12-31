import { describe, expect, it } from 'vitest'

import { suggestNextSet } from '@/domain/nextSet'

const set = (weight: number, reps: number) => ({ weight, reps })

describe('suggestNextSet', () => {
  it('has nothing to suggest without any set', () => {
    expect(suggestNextSet([], [])).toBeNull()
  })

  it('follows last time set by set', () => {
    const previous = [set(60, 8), set(62.5, 7)]
    expect(suggestNextSet([], previous)).toEqual(set(60, 8))
    expect(suggestNextSet([set(60, 8)], previous)).toEqual(set(62.5, 7))
  })

  it('keeps the steps of a pyramid when today is heavier or lighter', () => {
    const previous = [set(60, 10), set(70, 8), set(80, 6)]
    expect(suggestNextSet([set(62.5, 10)], previous)).toEqual(set(72.5, 8))
    expect(suggestNextSet([set(50, 10)], previous)).toEqual(set(60, 8))
  })

  it('repeats the last set beyond last time and without a last time', () => {
    expect(suggestNextSet([set(60, 8), set(60, 7)], [set(55, 10)])).toEqual(set(60, 7))
    expect(suggestNextSet([set(20, 12)], [])).toEqual(set(20, 12))
  })

  it('does not carry a difference over between bodyweight and extra weight', () => {
    expect(suggestNextSet([set(22.5, 8)], [set(20, 8), set(0, 12)])).toEqual(set(0, 12))
    expect(suggestNextSet([set(0, 12)], [set(0, 10), set(20, 8)])).toEqual(set(20, 8))
    // Pull-ups with extra weight for the first time stay weighted.
    expect(suggestNextSet([set(5, 8)], [set(0, 10), set(0, 9)])).toEqual(set(5, 9))
  })

  it('keeps last time’s weight when the difference would leave nothing', () => {
    expect(suggestNextSet([set(40, 8)], [set(80, 8), set(30, 12)])).toEqual(set(30, 12))
  })

  it('never suggests a negative weight or floating-point noise', () => {
    expect(suggestNextSet([set(0, 10)], [set(10, 10), set(5, 8)])).toEqual(set(0, 8))
    expect(suggestNextSet([set(1.1, 10)], [set(1, 10), set(3.2, 8)])).toEqual(set(3.3, 8))
  })
})
