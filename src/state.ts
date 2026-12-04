import type { Allergy, Budget, Diet, Here, PersonalTrip, Stay, Swipe, TripPref, Wish } from './types'
import type { GroupRule } from './model/rank'
import type { Booking } from './model/booking'
import { BECAUSES, RATINGS, WRONGS, type Visit } from './model/visit'
import { DEFAULT_WALK, MAX_WALK, MIN_WALK } from './model/here'

/** Shared by the whole group. Whoever starts the trip sets it, people who join get it filled in. */
// @hcai MM-01 The profile holds the person (name, diet, allergies), each trip holds its shared stay and dates set once by its starter, and every member's private mood and wishes (each a Must or a Prefer) live with the trip, so nobody mistakes their own wishes for group settings
export interface TripState {
  code: string
  /** 'owner' when this person started the trip, 'guest' when they joined by invite or code. */
  role: 'owner' | 'guest'
  stay: Stay
  from: string
  to: string
}

/** A trip this person was on before the current one. Only where and when is kept. */
export interface PastTrip {
  code: string
  stay: Stay
  from: string
  to: string
}

export interface State {
  /** Shape version of the saved state, see migrateState(). */
  v: number
  stage: 'welcome' | 'intro' | 'profile' | 'intro-trip' | 'trip' | 'create' | 'invite' | 'intro-wishes' | 'details' | 'intro-app' | 'ready' | 'app'
  name: string
  avatar: string
  diets: Diet[]
  /** Diets switched to Prefer. The others are Musts. Part of the profile, so it counts for every trip. */
  preferDiets: Diet[]
  allergies: Allergy[]
  /** Diets and allergies in the member's own words ('kosher', 'sesame'). Places do not list them, so they cannot hide places. */
  customDiets: string[]
  customAllergies: string[]
  trip: TripState
  /** Earlier trips, newest first. One trip is active at a time. */
  pastTrips: PastTrip[]
  /** Each member's own settings for this trip, by member id. Private to that member. Simulated members fall back to their persona. */
  personal: Record<string, PersonalTrip>
  /** "Book early first": the ranking is grouped by how early a place has to be reserved. */
  bookEarly: boolean
  /** How Swipe shows the places: one card at a time, or a list with like, don't mind and skip on each row. Saved per phone. */
  swipeView: 'cards' | 'list'
  /** Swipes made in this app, by member id. Simulated members also have seeded swipes. */
  swipes: Record<string, Swipe[]>
  muted: Record<string, string[]>
  pin: { restaurantId: string; by: string } | null
  /** Where you are right now, if you dropped a pin, and how far you want to walk from it. Only on this phone, never shared. */
  here: Here | null
  /** Tables this member booked on this trip, by restaurant id. Sample: nothing reaches a real restaurant. */
  bookings: Record<string, Booking>
  /** What this member told Charles after a booked table, by restaurant id. Private, per trip, on this phone. */
  visits: Record<string, Visit>
  /** True once Charles's explanation on Restaurants was closed with "Got it". He then waits in the corner. */
  seenRestaurantsTip: boolean
  /** Tabs where Charles already showed the main controls once ('swipe', 'ranking', 'trip', 'profile'). */
  tourSeen: string[]
  showPopularWith: boolean
  /** Members who let the group see their reasons by name. Missing means the member's default. */
  share: Record<string, boolean>
  /** How member scores become one group score. */
  rule: GroupRule
  /** Demo only: swipe and pin as another group member. */
  actingAs: string
}

/** The tabs that have a first-visit tour. */
export const TOUR_TABS = ['swipe', 'ranking', 'trip', 'profile']

export const STATE_VERSION = 6

export const EMPTY_PERSONAL: PersonalTrip = { prefs: [], mustPrefs: [], wishes: [], budget: null }

export const initialState: State = {
  v: STATE_VERSION,
  stage: 'welcome',
  name: '',
  avatar: '',
  diets: [],
  preferDiets: [],
  allergies: [],
  customDiets: [],
  customAllergies: [],
  trip: { code: '', role: 'guest', stay: { kind: 'area', id: 'gotic' }, from: '2026-11-20', to: '2026-11-23' },
  pastTrips: [],
  personal: {},
  bookEarly: false,
  swipeView: 'cards',
  swipes: {},
  muted: {},
  pin: null,
  here: null,
  bookings: {},
  visits: {},
  seenRestaurantsTip: false,
  tourSeen: [],
  showPopularWith: false,
  share: {},
  rule: 'average',
  actingAs: 'me',
}

// 'treat' (Happy to splurge) is no longer offered, so an old saved one is dropped instead of steering the ranking unseen
const MOODS: TripPref[] = ['traditional', 'trendy', 'local', 'near']
const STAGES: State['stage'][] = ['welcome', 'intro', 'profile', 'intro-trip', 'trip', 'create', 'invite', 'intro-wishes', 'details', 'intro-app', 'ready', 'app']

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : [])

function migrateStay(raw: Record<string, unknown>): Stay {
  const s = raw.stay
  if (isObj(s) && s.kind === 'custom' && typeof s.latitude === 'number' && typeof s.longitude === 'number')
    return { kind: 'custom', label: typeof s.label === 'string' ? s.label : '', latitude: s.latitude, longitude: s.longitude }
  if (isObj(s) && s.kind === 'area' && typeof s.id === 'string') return { kind: 'area', id: s.id }
  // v2 kept the preset area as hotelId
  if (typeof raw.hotelId === 'string') return { kind: 'area', id: raw.hotelId }
  return initialState.trip.stay
}

function migrateTrip(raw: Record<string, unknown>): TripState {
  return {
    code: typeof raw.code === 'string' ? raw.code : '',
    role: raw.role === 'owner' ? 'owner' : 'guest',
    stay: migrateStay(raw),
    from: typeof raw.from === 'string' ? raw.from : initialState.trip.from,
    to: typeof raw.to === 'string' ? raw.to : initialState.trip.to,
  }
}

function migratePersonal(raw: unknown): PersonalTrip {
  if (!isObj(raw)) return EMPTY_PERSONAL
  const prefs = strings(raw.prefs)
  const b = isObj(raw.budget) ? Number(raw.budget.maxPriceLevel) : NaN
  // v2 had "Keep it cheap" as a trip preference, now it is a personal budget
  const budgetMust = isObj(raw.budget) && raw.budget.must === true
  const budget: Budget | null =
    b >= 1 && b <= 4 ? { maxPriceLevel: b as Budget['maxPriceLevel'], must: budgetMust } : prefs.includes('budget') ? { maxPriceLevel: 2, must: false } : null
  // "Top rated" is gone: ratings are on every card
  const moods = prefs.filter((p): p is TripPref => (MOODS as string[]).includes(p))
  // up to v5 typed wishes were "must-haves" and "own preferences" that only moved the score: they come back as Prefer
  const wishes: Wish[] = []
  const add = (text: string, must: boolean) => {
    if (text.trim() && !wishes.some((w) => w.text.toLowerCase() === text.toLowerCase())) wishes.push({ text, must })
  }
  for (const w of Array.isArray(raw.wishes) ? raw.wishes : []) if (isObj(w) && typeof w.text === 'string') add(w.text, w.must === true)
  for (const h of Array.isArray(raw.mustHaves) ? raw.mustHaves : []) if (isObj(h) && typeof h.text === 'string') add(h.text, false)
  for (const t of strings(raw.customPrefs)) add(t, false)
  return {
    prefs: moods,
    // 'near' is never a Must: the walking circle is already the hard limit for distance
    mustPrefs: strings(raw.mustPrefs).filter((p): p is TripPref => moods.includes(p as TripPref) && p !== 'near'),
    wishes,
    budget,
  }
}

/** v5 added visits. Anything that is not a well-formed answer is dropped, so a broken entry can never teach the model. */
function migrateVisits(raw: unknown): Record<string, Visit> {
  const out: Record<string, Visit> = {}
  if (!isObj(raw)) return out
  for (const [id, v] of Object.entries(raw)) {
    if (!isObj(v) || (v.status !== 'skipped' && v.status !== 'not-gone' && v.status !== 'rated')) continue
    const rating = RATINGS.find((r) => r === v.rating)
    // a rated visit without its rating says nothing
    if (v.status === 'rated' && !rating) continue
    const because = BECAUSES.find((b) => b === v.because)
    const wrong = WRONGS.filter((w) => Array.isArray(v.wrong) && v.wrong.includes(w))
    out[id] = {
      restaurantId: id, by: typeof v.by === 'string' ? v.by : 'me', status: v.status,
      ...(v.status === 'rated' ? { rating, ...(because ? { because } : {}), ...(wrong.length ? { wrong } : {}) } : {}),
    }
  }
  return out
}

/**
 * Turns whatever was saved in this browser into a valid current State.
 * Old shapes are moved to their new place (v2: trip.hotelId and trip.prefs), fields that no longer exist
 * (v3: the booking mode `when`, `night` and `seenDashboard`) are dropped, unknown values fall back to defaults.
 */
export function migrateState(raw: unknown): State {
  if (!isObj(raw)) return initialState
  const s = { ...initialState, ...raw } as State & Record<string, unknown>
  const oldTrip = isObj(raw.trip) ? raw.trip : {}
  const personal: Record<string, PersonalTrip> = {}
  if (isObj(raw.personal)) for (const [id, p] of Object.entries(raw.personal)) personal[id] = migratePersonal(p)
  if (!personal.me && 'prefs' in oldTrip) personal.me = migratePersonal({ prefs: oldTrip.prefs })
  const muted: Record<string, string[]> = {}
  if (isObj(raw.muted))
    for (const [id, list] of Object.entries(raw.muted)) muted[id] = strings(list).map((f) => (f === 'vibe:fancy' ? 'vibe:posh' : f))
  const pastTrips = Array.isArray(raw.pastTrips)
    ? raw.pastTrips.filter(isObj).map((t) => { const { code, stay, from, to } = migrateTrip(t); return { code, stay, from, to } })
    : []
  return {
    v: STATE_VERSION,
    stage: STAGES.includes(s.stage) ? s.stage : initialState.stage,
    name: typeof s.name === 'string' ? s.name : '',
    avatar: typeof s.avatar === 'string' ? s.avatar : '',
    diets: Array.isArray(s.diets) ? s.diets : [],
    preferDiets: Array.isArray(s.preferDiets) ? s.preferDiets.filter((d) => Array.isArray(s.diets) && s.diets.includes(d)) : [],
    allergies: Array.isArray(s.allergies) ? s.allergies : [],
    customDiets: strings(s.customDiets),
    customAllergies: strings(s.customAllergies),
    trip: migrateTrip(oldTrip),
    pastTrips,
    personal,
    bookEarly: s.bookEarly === true,
    swipeView: s.swipeView === 'list' ? 'list' : 'cards',
    swipes: isObj(s.swipes) ? s.swipes : {},
    muted,
    pin: isObj(s.pin) ? s.pin : null,
    here: isObj(s.here) && typeof s.here.label === 'string' && Number.isFinite(s.here.latitude) && Number.isFinite(s.here.longitude)
      ? { label: s.here.label, latitude: s.here.latitude as number, longitude: s.here.longitude as number,
          walkMin: s.here.walkMin === null ? null : Number.isFinite(s.here.walkMin) ? Math.min(MAX_WALK, Math.max(MIN_WALK, s.here.walkMin as number)) : DEFAULT_WALK,
          atStay: s.here.atStay === true } : null,
    bookings: isObj(s.bookings) ? (s.bookings as Record<string, Booking>) : {},
    visits: migrateVisits(raw.visits),
    seenRestaurantsTip: s.seenRestaurantsTip === true,
    tourSeen: strings(s.tourSeen).filter((t) => TOUR_TABS.includes(t)),
    showPopularWith: s.showPopularWith === true,
    share: isObj(s.share) ? s.share : {},
    rule: s.rule === 'least-misery' ? 'least-misery' : 'average',
    actingAs: typeof s.actingAs === 'string' ? s.actingAs : 'me',
  }
}

/** A member's own trip settings: what they saved, or the given fallback (a persona's defaults). */
export function personalOf(s: State, memberId: string, fallback: PersonalTrip = EMPTY_PERSONAL): PersonalTrip {
  return s.personal[memberId] ?? fallback
}

/** State patch that changes one member's own trip settings. */
export function patchPersonal(s: State, memberId: string, patch: Partial<PersonalTrip>, fallback?: PersonalTrip): Partial<State> {
  return { personal: { ...s.personal, [memberId]: { ...personalOf(s, memberId, fallback), ...patch } } }
}

/** State patch that changes the shared trip (stay, dates). */
export function patchTrip(s: State, patch: Partial<TripState>): Partial<State> {
  return { trip: { ...s.trip, ...patch } }
}

/**
 * State patch that starts a new trip and keeps the profile (name, avatar, diet, allergies, settings, forgotten tastes).
 * The current trip moves to past trips with only where and when. Everything that belonged to it starts fresh:
 * the group's swipes, private wishes, pin, bookings, what was said about visits, and the fairness rule. Then setup continues at the trip step.
 */
export function startNewTrip(s: State): Partial<State> {
  const { code, stay, from, to } = s.trip
  return {
    stage: 'trip',
    pastTrips: code ? [{ code, stay, from, to }, ...s.pastTrips] : s.pastTrips,
    trip: initialState.trip,
    personal: {},
    swipes: {},
    pin: null,
    here: null,
    bookings: {},
    visits: {},
    rule: initialState.rule,
    actingAs: 'me',
  }
}
