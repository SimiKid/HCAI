import { describe, expect, it } from 'vitest'
import { bookingRef, dietNote, tripDays } from './booking'

describe('booking', () => {
  it('lists the trip days from first to last', () => {
    expect(tripDays('2026-11-20', '2026-11-23')).toEqual(['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'])
    expect(tripDays('2026-11-30', '2026-12-01')).toEqual(['2026-11-30', '2026-12-01'])
    expect(tripDays('not a date', '2026-12-01')).toEqual([])
  })

  it('puts the whole table\'s diets and allergies in one note, once each and without names', () => {
    const note = dietNote([
      { diets: ['vegetarian'], allergies: ['nuts'] },
      { diets: ['vegetarian'], allergies: [], customAllergies: ['Sesame'] },
    ])
    expect(note).toBe('vegetarian, no nuts, no sesame')
  })

  it('gives a stable short reference', () => {
    const ref = bookingRef('osm-1', '2026-11-20', '20:00')
    expect(ref).toMatch(/^FC-[A-Z2-9]{4}$/)
    expect(bookingRef('osm-1', '2026-11-20', '20:00')).toBe(ref)
    expect(bookingRef('osm-1', '2026-11-20', '21:00')).not.toBe(ref)
  })
})
