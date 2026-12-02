import type { Restaurant } from '../types'
import { matchText } from '../model/musthave'

/** The city of the trip. Barcelona is the only city with restaurant data in the prototype. */
export const TRIP_CITY = 'Barcelona'

/**
 * What people come to a city to eat, as one-tap ideas for "Add anything you want on this trip".
 * More cities are listed so the list grows with the data (pici in Florence, pastéis de nata in Lisbon).
 */
export const LOCAL_FOOD: Record<string, string[]> = {
  Barcelona: ['Paella', 'Tapas', 'Vermouth', 'Pa amb tomàquet', 'Black rice', 'Bombas', 'Crema catalana', 'Croquetas', 'Seafood'],
  Florence: ['Pici', 'Bistecca alla fiorentina', 'Lampredotto', 'Ribollita', 'Pappardelle'],
  Lisbon: ['Pastéis de nata', 'Bacalhau', 'Sardines', 'Bifana', 'Ginjinha'],
  Naples: ['Pizza', 'Sfogliatella', 'Ragù', 'Frittatina'],
}

// @hcai MM-04 Local dishes are offered as one-tap ideas for this city, and only when at least one place in the data has them, so an idea never leads nowhere
/** Local ideas for the city that match at least one place and are not already on the member's list. */
export function localIdeas(city: string, restaurants: Restaurant[], taken: string[]): string[] {
  const have = new Set(taken.map((t) => t.toLowerCase()))
  return (LOCAL_FOOD[city] ?? []).filter((d) => !have.has(d.toLowerCase()) && restaurants.some((r) => matchText(r, d)))
}
