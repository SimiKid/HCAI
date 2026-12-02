import { describe, expect, it } from 'vitest'
import type { Features, Member, Swipe } from '../types'
import type { Booking } from './booking'
import { VISIT_STRENGTH, learn } from './learn'
import { swipeOn } from './rank'
import { isOver, toAsk, visitLine, visitSwipes, type Visit } from './visit'
import { initialState, migrateState, startNewTrip, STATE_VERSION } from '../state'
import { eraseLearning } from '../store'

const at = (iso: string) => new Date(iso).getTime()
const table = (over: Partial<Booking> = {}): Booking => ({ restaurantId: 'a', day: '2026-11-20', time: '20:00', size: 4, note: '', ref: 'FC-TEST', ...over })
const rated = (over: Partial<Visit> = {}): Visit => ({ restaurantId: 'a', by: 'me', status: 'rated', rating: 'loved', ...over })

const features: Record<string, Features> = {
  a: { _bias: 1, 'cuisine:tapas': 1, 'vibe:cosy': 1, 'price:low': 0.5, near: 0.8 },
  b: { _bias: 1, 'cuisine:pizza': 1, 'vibe:lively': 1, 'price:high': 0.5, near: 0.2 },
}

describe('when Charles asks about a visit', () => {
  it('waits until the dinner is over', () => {
    const b = table({ madeAt: at('2026-11-18T10:00:00') })
    expect(isOver(b, at('2026-11-20T19:00:00'))).toBe(false)
    expect(isOver(b, at('2026-11-20T21:00:00'))).toBe(false)
    expect(isOver(b, at('2026-11-20T22:30:00'))).toBe(true)
  })

  it('does not treat a table booked after its own time as a visit', () => {
    // the demo trip lies in the past: a table booked today for then was never sat at
    expect(isOver(table({ madeAt: at('2026-12-02T10:00:00') }), at('2026-12-02T10:05:00'))).toBe(false)
    // a booking saved before bookings had a time stamp counts by its date alone
    expect(isOver(table(), at('2026-12-02T10:05:00'))).toBe(true)
    expect(isOver(table({ day: 'someday' }), at('2026-12-02T10:05:00'))).toBe(false)
  })

  it('asks once per table, oldest first, and never again after any answer', () => {
    const now = at('2026-11-25T12:00:00')
    const bookings = { a: table(), b: table({ restaurantId: 'b', day: '2026-11-19' }), c: table({ restaurantId: 'c', day: '2026-11-30' }) }
    expect(toAsk(bookings, {}, now).map((b) => b.restaurantId)).toEqual(['b', 'a'])
    expect(toAsk(bookings, { b: { restaurantId: 'b', by: 'me', status: 'skipped' } }, now).map((b) => b.restaurantId)).toEqual(['a'])
    expect(toAsk(bookings, { b: rated({ restaurantId: 'b' }), a: { restaurantId: 'a', by: 'me', status: 'not-gone' } }, now)).toEqual([])
  })
})

describe('what a visit teaches', () => {
  it('turns only loved and "not for me" into swipes, for the member who answered', () => {
    const visits: Record<string, Visit> = {
      a: rated({ because: 'food' }),
      b: rated({ restaurantId: 'b', rating: 'bad' }),
      c: rated({ restaurantId: 'c', rating: 'fine' }),
      d: { restaurantId: 'd', by: 'me', status: 'not-gone' },
      e: { restaurantId: 'e', by: 'me', status: 'skipped' },
      f: rated({ restaurantId: 'f', by: 'mia' }),
    }
    expect(visitSwipes(visits, 'me')).toEqual([
      { restaurantId: 'a', liked: true, visited: true, because: 'food' },
      { restaurantId: 'b', liked: false, visited: true },
    ])
    expect(visitSwipes(visits, 'mia')).toEqual([{ restaurantId: 'f', liked: true, visited: true }])
  })

  it('counts a visit as several swipes on the same place', () => {
    const swipe: Swipe = { restaurantId: 'a', liked: true }
    const once = learn([], [swipe], features)
    const visit = learn([], visitSwipes({ a: rated() }, 'me'), features)
    const repeated = learn([], Array.from({ length: VISIT_STRENGTH }, () => swipe), features)
    expect(visit['cuisine:tapas']).toBeGreaterThan(once['cuisine:tapas'])
    expect(visit).toEqual(repeated)
  })

  it('learns only the part the visit was about', () => {
    const w = learn([], visitSwipes({ a: rated({ rating: 'bad', because: 'price' }) }, 'me'), features)
    expect(w['price:low']).toBeLessThan(0)
    expect(w['cuisine:tapas']).toBeUndefined()
    expect(w['vibe:cosy']).toBeUndefined()
  })

  it('teaches nothing when it was fine, and forgetting a visit brings the old taste back', () => {
    const swipes: Swipe[] = [{ restaurantId: 'b', liked: false }]
    const before = learn(['near'], swipes, features)
    expect(learn(['near'], [...swipes, ...visitSwipes({ a: rated({ rating: 'fine' }) }, 'me')], features)).toEqual(before)
    const withVisit = learn(['near'], [...swipes, ...visitSwipes({ a: rated() }, 'me')], features)
    expect(withVisit).not.toEqual(before)
    expect(learn(['near'], [...swipes, ...visitSwipes({}, 'me')], features)).toEqual(before)
  })

  it('beats a swipe on the same place, and does not count as a swipe', () => {
    const member = { swipes: [{ restaurantId: 'a', liked: true }], visits: visitSwipes({ a: rated({ rating: 'bad' }) }, 'me') } as Member
    expect(swipeOn(member, 'a')).toBe(false)
    expect(swipeOn(member, 'b')).toBe(null)
    expect(member.swipes).toHaveLength(1)
  })

  it('says it in the member\'s words', () => {
    expect(visitLine(rated())).toBe('You loved it')
    expect(visitLine(rated({ rating: 'bad' }))).toBe('It was not for you')
    expect(visitLine({ restaurantId: 'a', by: 'me', status: 'skipped' })).toBe('')
    expect(visitLine(undefined)).toBe('')
  })
})

describe('visits in the saved state', () => {
  it('gives an older save an empty list and the new version', () => {
    const s = migrateState({ v: 4, stage: 'app', name: 'Simi', bookings: { a: table() } })
    expect(s.v).toBe(STATE_VERSION)
    expect(s.visits).toEqual({})
    expect(s.bookings.a.ref).toBe('FC-TEST')
  })

  it('keeps well-formed answers and drops the rest', () => {
    const s = migrateState({
      visits: {
        a: { restaurantId: 'a', by: 'me', status: 'rated', rating: 'loved', because: 'food', wrong: ['price', 'nonsense'] },
        b: { status: 'rated' },
        c: { status: 'rated', rating: 'great' },
        d: { status: 'skipped', rating: 'loved' },
        e: 'yes',
        f: { status: 'rated', rating: 'bad', because: 'weather' },
      },
    })
    expect(s.visits).toEqual({
      a: { restaurantId: 'a', by: 'me', status: 'rated', rating: 'loved', because: 'food', wrong: ['price'] },
      d: { restaurantId: 'd', by: 'me', status: 'skipped' },
      f: { restaurantId: 'f', by: 'me', status: 'rated', rating: 'bad' },
    })
  })

  it('knows the create-trip step and falls back for an unknown one', () => {
    expect(migrateState({ stage: 'create' }).stage).toBe('create')
    expect(migrateState({ stage: 'nowhere' }).stage).toBe('welcome')
  })

  it('starts a new trip without the old visits, and a reset forgets only that member\'s', () => {
    const s = { ...initialState, trip: { ...initialState.trip, code: 'BCN-TEST' }, visits: { a: rated(), f: rated({ restaurantId: 'f', by: 'mia' }) } }
    expect(startNewTrip(s).visits).toEqual({})
    expect(eraseLearning(s, 'me').visits).toEqual({ f: rated({ restaurantId: 'f', by: 'mia' }) })
  })
})
