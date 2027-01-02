import { describe, expect, it } from 'vitest'

import { barFor, guessBar, platesPerSide } from '@/domain/barbell'

describe('platesPerSide', () => {
  it('loads the heaviest plates first', () => {
    expect(platesPerSide(65, 20)).toEqual([20, 2.5])
    expect(platesPerSide(142.5, 20)).toEqual([25, 25, 10, 1.25])
    expect(platesPerSide(62.5, 15)).toEqual([20, 2.5, 1.25])
  })

  it('needs no plates for the empty bar', () => {
    expect(platesPerSide(20, 20)).toEqual([])
  })

  it('has no answer for a weight that cannot be loaded', () => {
    expect(platesPerSide(15, 20)).toBeNull()
    expect(platesPerSide(61, 20)).toBeNull()
    expect(platesPerSide(62.501, 20)).toBeNull()
  })
})

describe('the bar of an exercise', () => {
  it.each([
    ['Bankdrücken', 20],
    ['Langhantelrudern', 20],
    ['Kniebeugen', 20],
    ['Rumänisches Kreuzheben', 20],
    ['Bankdrücken Kurzhantel', 0],
    ['Schrägbankdrücken KH', 0],
    ['Bulgarische Kniebeuge', 0],
    ['Kreuzheben an der Multipresse', 0],
    ['Seitheben', 0],
    ['Klimmzüge', 0],
  ])('guesses it for %s', (name, bar) => {
    expect(guessBar(name)).toBe(bar)
  })

  it('prefers the choice of the user', () => {
    expect(barFor({ name: 'Bankdrücken', barKg: 0 })).toBe(0)
    expect(barFor({ name: 'Bizepscurls', barKg: 10 })).toBe(10)
  })
})
