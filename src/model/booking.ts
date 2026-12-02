import type { Restaurant } from '../types'

/** How early the group has to reserve a place. Sample data, read from `sample.booking`. */
export type Lead = 'walk-in' | 'same-day' | 'day-before' | 'before-trip'

/** Earliest booking first: the order of the groups under "Book early first". */
export const LEADS: Lead[] = ['before-trip', 'day-before', 'same-day', 'walk-in']

// @hcai AMR-04 Every place says how early to reserve in the same four short labels on the swipe card, the list and the bill, no dates to pick
export const LEAD_LABEL: Record<Lead, string> = {
  'walk-in': 'Walk in',
  'same-day': 'Book the same day',
  'day-before': 'Book a day ahead',
  'before-trip': 'Book before you go',
}

/** How early a place has to be reserved. A place with easy walk-ins needs no booking at all. */
export function leadOf(r: Restaurant): Lead {
  const { walkIn, bookAhead } = r.sample.booking
  return walkIn === 'easy' ? 'walk-in' : bookAhead
}

/**
 * The double sort behind "Book early first": groups by how early a place has to be reserved,
 * earliest first, and keeps the given order (the group ranking) inside each group. Empty groups are left out.
 */
export function byLead<T extends { restaurant: Restaurant }>(items: T[]): { lead: Lead; items: T[] }[] {
  return LEADS.map((lead) => ({ lead, items: items.filter((x) => leadOf(x.restaurant) === lead) })).filter((g) => g.items.length > 0)
}

/** A table this member booked, kept on this phone. Sample: nothing reaches a real restaurant in the prototype. */
export interface Booking {
  restaurantId: string
  /** ISO date, one of the trip's days. */
  day: string
  time: string
  size: number
  /** What the restaurant is told about diets and allergies, never with names. Empty for none. */
  note: string
  ref: string
  /** When the table was booked, in ms. Missing on bookings saved before visits existed. */
  madeAt?: number
}

/** The trip's days as ISO dates, at most two weeks. */
export function tripDays(from: string, to: string): string[] {
  const start = new Date(from + 'T12:00:00')
  const end = new Date(to + 'T12:00:00')
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return []
  const out: string[] = []
  for (const d = new Date(start); d <= end && out.length < 14; d.setDate(d.getDate() + 1)) out.push(d.toISOString().slice(0, 10))
  return out
}

/** "Fri 20 Nov". */
export const dayLabel = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

// @hcai AMR-05 The note to the restaurant lists the group's diets and allergies together, never whose they are
/** Everything the table cannot eat, as one line for the restaurant: "vegetarian, no nuts, no sesame". No names. */
export function dietNote(members: { diets: string[]; allergies: string[]; customDiets?: string[]; customAllergies?: string[] }[]): string {
  const diets = new Set<string>()
  const allergies = new Set<string>()
  for (const m of members) {
    for (const d of [...m.diets, ...(m.customDiets ?? [])]) diets.add(d.toLowerCase())
    for (const a of [...m.allergies, ...(m.customAllergies ?? [])]) allergies.add(a.toLowerCase())
  }
  return [...diets, ...[...allergies].map((a) => `no ${a}`)].join(', ')
}

/** A short, stable reference like "FC-7K2Q" for a booking. Sample, like the booking itself. */
export function bookingRef(restaurantId: string, day: string, time: string): string {
  let h = 0
  for (const ch of restaurantId + day + time) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 4; i++) { s += abc[h % abc.length]; h = Math.floor(h / abc.length) }
  return `FC-${s}`
}
