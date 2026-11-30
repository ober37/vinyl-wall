import { describe, expect, it } from 'vitest'
import { shortDate } from './record'

// one cached formatter (#195): the same text toLocaleDateString gave, and anything that isn't a date passes through
describe('shortDate', () => {
  it('reads a date as the month and day, as before', () => {
    for (const d of ['2026-11-02', '2026-01-31', '2024-02-29'])
      expect(shortDate(d)).toBe(new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))
  })
  it('leaves what is not a date as it is', () => {
    expect(shortDate('soon')).toBe('soon')
  })
})
