import type { Here, LatLng, Restaurant } from '../types'
import { distanceKm } from './features'

/** Minutes of walking per km, the same pace as the walking times on cards. */
export const MIN_PER_KM = 13
export const MIN_WALK = 5
export const MAX_WALK = 30
export const DEFAULT_WALK = 15

/** The radius of the circle around a pin, in km. */
export const radiusKm = (walkMin: number) => walkMin / MIN_PER_KM

/** True when a place is inside the circle. */
export const inCircle = (here: Here, p: LatLng) => distanceKm(here, p) <= radiusKm(here.walkMin)

// @hcai HCAI-02 A pin with a walking radius narrows every list to the circle the member drew, shown on the map, so the filter is never hidden
/** The places inside the pin's circle, or every place when there is no pin. */
export function nearHere(restaurants: Restaurant[], here: Here | null): Restaurant[] {
  return here ? restaurants.filter((r) => inCircle(here, r.location)) : restaurants
}
