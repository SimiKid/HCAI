import type { Here, LatLng, Restaurant } from '../types'
import { distanceKm } from './features'

/** Minutes of walking per km, the same pace as the walking times on cards. */
export const MIN_PER_KM = 13
export const MIN_WALK = 5
export const MAX_WALK = 30
export const DEFAULT_WALK = 15
/** The slider stop past the largest radius: any distance. */
export const ANY_STOP = MAX_WALK + 5

/** The radius of the circle around a pin, in km. */
export const radiusKm = (walkMin: number) => walkMin / MIN_PER_KM

/** True when a place is inside the circle, or there is no circle. */
export const inCircle = (here: Here, p: LatLng) => here.walkMin === null || distanceKm(here, p) <= radiusKm(here.walkMin)

// @hcai HCAI-02 A pin or the stay with a walking radius narrows every list to the circle the member drew, shown on the map, so the filter is never hidden
/** The places inside the circle, or every place when there is no circle. */
export function nearHere(restaurants: Restaurant[], here: Here | null): Restaurant[] {
  return here && here.walkMin !== null ? restaurants.filter((r) => inCircle(here, r.location)) : restaurants
}
