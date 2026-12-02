import type { Because, Swipe } from '../types'
import type { Booking } from './booking'

/** How a visit was, in three words. 'fine' teaches nothing, like "Don't mind" on a card. */
export type VisitRating = 'loved' | 'fine' | 'bad'

/** What Charles showed about a place that turned out different. */
export type VisitWrong = 'walk' | 'price' | 'vibe' | 'booking'

export const WRONG_LABEL: Record<VisitWrong, string> = {
  walk: 'the walk was longer',
  price: 'it was pricier',
  vibe: 'the vibe was different',
  booking: 'the table was harder to get',
}

/**
 * What a member told Charles after a booked table. Private to that member, kept per trip on this phone.
 * 'skipped': they did not want to be asked. 'not-gone': they did not go. Neither teaches anything.
 */
export interface Visit {
  restaurantId: string
  /** The member who answered. Only their taste learns from it. */
  by: string
  status: 'skipped' | 'not-gone' | 'rated'
  rating?: VisitRating
  /** What it was mostly about, in the same four words a swipe uses. */
  because?: Because
  wrong?: VisitWrong[]
}

export const RATINGS: VisitRating[] = ['loved', 'fine', 'bad']
export const BECAUSES: Because[] = ['food', 'vibe', 'price', 'near']
export const WRONGS: VisitWrong[] = ['walk', 'price', 'vibe', 'booking']

/** A dinner takes about this long: Charles asks after the table's time plus this. */
const DINNER_MS = 2 * 60 * 60 * 1000

const startOf = (b: Booking) => new Date(`${b.day}T${b.time || '12:00'}:00`).getTime()

/**
 * True once the booked dinner is over. A table that was booked after its own time (only possible when the
 * trip's dates are already in the past, as in the demo) is not a visit by itself: nobody can have been there.
 */
export function isOver(b: Booking, now: number): boolean {
  const start = startOf(b)
  if (Number.isNaN(start)) return false
  if (b.madeAt !== undefined && b.madeAt >= start) return false
  return now >= start + DINNER_MS
}

// Charles asks about a place only once its dinner is over, only once per table, and never again after any answer, "Not now" included
/** The tables Charles may ask about, oldest first: their dinner is over and nothing was answered yet. */
export function toAsk(bookings: Record<string, Booking>, visits: Record<string, Visit>, now: number): Booking[] {
  return Object.values(bookings)
    .filter((b) => isOver(b, now) && !visits[b.restaurantId])
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))
}

/**
 * What one member's visits teach, as swipes marked `visited`: loved is a like, "not for me" a skip.
 * "It was fine", not gone and skipped questions teach nothing.
 */
export function visitSwipes(visits: Record<string, Visit>, memberId: string): Swipe[] {
  return Object.values(visits)
    .filter((v) => v.by === memberId && v.status === 'rated' && (v.rating === 'loved' || v.rating === 'bad'))
    .map((v) => ({ restaurantId: v.restaurantId, liked: v.rating === 'loved', visited: true, ...(v.because ? { because: v.because } : {}) }))
}

/** "You loved it", "You found it fine", "It was not for you". Empty when nothing was rated. */
export function visitLine(v: Visit | undefined): string {
  if (v?.status !== 'rated') return ''
  return v.rating === 'loved' ? 'You loved it' : v.rating === 'bad' ? 'It was not for you' : 'You found it fine'
}
