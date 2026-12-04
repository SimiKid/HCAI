import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Features, Member, Place, Restaurant, Swipe, Weights } from './types'
import { resolveStay } from './data/source'
import { simulatedMembers } from './data/members'
import { featuresOf } from './model/features'
import { learn } from './model/learn'
import { visitSwipes } from './model/visit'
import { initialState, migrateState, personalOf, type State } from './state'

export { initialState, migrateState, patchPersonal, patchTrip, personalOf, startNewTrip, type PastTrip, type State, type TripState } from './state'

// same key as v2: migrateState() moves an old saved state to the new shape
const KEY = 'restaurant-tinder-v2'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? migrateState(JSON.parse(raw)) : initialState
  } catch {
    return initialState
  }
}

interface Store {
  state: State
  set: (patch: Partial<State> | ((s: State) => Partial<State>)) => void
  restaurants: Restaurant[]
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ restaurants, children }: { restaurants: Restaurant[]; children: ReactNode }) {
  const [state, setState] = useState<State>(load)
  // profile, swipes and the learned taste stay in this browser's storage, nothing is sent to a server
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* private mode: the app still works for this visit */
    }
  }, [state])
  const store = useMemo<Store>(
    () => ({
      state,
      restaurants,
      set: (patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) })),
    }),
    [state, restaurants],
  )
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider missing')
  return s
}

export interface Group {
  /** Where the group stays, a typed address with its pin. All walking times start here. */
  hotel: Place
  features: Record<string, Features>
  members: Member[]
  weights: Record<string, Weights>
  /** The member who swipes and pins right now. */
  actor: Member
}

// @hcai AMR-15 "Don't mind" is a third answer next to like and skip: the card is done, but the model learns nothing from it and it does not count as a swipe
const real = (list: Swipe[] = []) => list.filter((s) => !s.unsure)
const unsureOf = (list: Swipe[] = []) => list.filter((s) => s.unsure).map((s) => s.restaurantId)

export function useGroup(): Group {
  const { state, restaurants } = useStore()
  const stayKey = JSON.stringify(state.trip.stay)
  const hotel = useMemo(() => resolveStay(state.trip.stay), [stayKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const features = useMemo(
    () => Object.fromEntries(restaurants.map((r) => [r.id, featuresOf(r, hotel)])),
    [restaurants, hotel],
  )
  const sims = useMemo(() => simulatedMembers(restaurants, features), [restaurants, features])
  return useMemo(() => {
    const mine = personalOf(state, 'me')
    const me: Member = {
      id: 'me',
      name: state.name.trim() || 'You',
      color: '#E0144C',
      avatar: state.avatar,
      diets: state.diets,
      preferDiets: state.preferDiets,
      allergies: state.allergies,
      customDiets: state.customDiets,
      customAllergies: state.customAllergies,
      tripPrefs: mine.prefs,
      mustPrefs: mine.mustPrefs,
      wishes: mine.wishes,
      budget: mine.budget,
      swipes: real(state.swipes.me),
      visits: visitSwipes(state.visits, 'me'),
      unsure: unsureOf(state.swipes.me),
      muted: state.muted.me ?? [],
      sharesReasons: state.share.me ?? false,
      simulated: false,
    }
    const members = [
      me,
      ...sims.map((m) => {
        const own = personalOf(state, m.id, { prefs: m.tripPrefs, mustPrefs: m.mustPrefs, wishes: m.wishes, budget: m.budget })
        return {
        ...m,
        tripPrefs: own.prefs,
        mustPrefs: own.mustPrefs,
        wishes: own.wishes,
        budget: own.budget,
        swipes: [...m.swipes, ...real(state.swipes[m.id])],
        visits: visitSwipes(state.visits, m.id),
        unsure: unsureOf(state.swipes[m.id]),
        muted: state.muted[m.id] ?? [],
        sharesReasons: state.share[m.id] ?? m.sharesReasons,
        }
      }),
    ]
    const weights = Object.fromEntries(
      // what a member told Charles about a visit is learned after their swipes, and more strongly
      members.map((m) => [m.id, learn(m.tripPrefs, [...m.swipes, ...(m.visits ?? [])], features, m.muted)]),
    )
    const actor = members.find((m) => m.id === state.actingAs) ?? me
    return { hotel, features, members, weights, actor }
  }, [state, sims, features, hotel])
}

// one tap erases everything the app learned about me, a second one deletes the whole profile
export function eraseLearning(s: State, memberId: string): Partial<State> {
  return {
    swipes: { ...s.swipes, [memberId]: [] },
    muted: { ...s.muted, [memberId]: [] },
    // what they said about visits is learning too
    visits: Object.fromEntries(Object.entries(s.visits).filter(([, v]) => v.by !== memberId)),
  }
}

export function deleteProfile(): State {
  return initialState
}
