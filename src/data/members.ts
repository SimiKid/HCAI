import type { Allergy, Budget, Diet, Features, Member, MustHave, Restaurant, Swipe, TripPref, Weights } from '../types'
import { score } from '../model/learn'

interface Persona {
  id: string
  name: string
  color: string
  avatar: string
  diets: Diet[]
  allergies: Allergy[]
  tripPrefs: TripPref[]
  customPrefs: string[]
  /** Private: only this persona sees them. They show that must-haves move a score without being named to others. */
  mustHaves: MustHave[]
  budget: Budget | null
  /** What this person really likes. Only used to generate their swipes, the app never reads it. */
  taste: Weights
  swipeCount: number
  seed: number
  /** Whether this persona lets the group see their reasons by name. */
  shares: boolean
}

// Personas come from the interviews in the task analysis (1.1): vegetarian needs,
// budget, a friend who only eats food they know, an organiser who wants local food.
const PERSONAS: Persona[] = [
  {
    id: 'mia', name: 'Mia', color: '#7C5CE0', avatar: 'avocado+headphones', diets: ['vegetarian'], allergies: [], tripPrefs: ['trendy'], customPrefs: ['cosy'], mustHaves: [], budget: null,
    taste: { _bias: -0.3, 'cuisine:vegan': 2, 'cuisine:indian': 1.2, 'cuisine:lebanese': 1.2, 'cuisine:mexican': 1, 'vibe:trendy': 1, 'vibe:cosy': 0.6, 'cuisine:steak': -2, 'cuisine:seafood': -1.5 },
    swipeCount: 28, seed: 11, shares: true,
  },
  {
    id: 'jonas', name: 'Jonas', color: '#1F8A70', avatar: 'pizza+shades', diets: [], allergies: [], tripPrefs: ['near'], customPrefs: [], mustHaves: [], budget: { maxPriceLevel: 2 },
    taste: { _bias: -0.2, 'price:low': 2, 'price:high': -2.5, near: 1, 'cuisine:pizza': 0.8, 'cuisine:burger': 0.8, 'cuisine:mexican': 0.6 },
    swipeCount: 9, seed: 23, shares: false,
  },
  {
    id: 'elif', name: 'Elif', color: '#D9730D', avatar: 'egg+beret', diets: [], allergies: [], tripPrefs: [], customPrefs: [], mustHaves: [{ text: 'pizza' }], budget: null,
    taste: { _bias: -0.2, 'cuisine:pizza': 2, 'cuisine:italian': 1.8, 'cuisine:burger': 1.2, 'cuisine:steak': 1.2, 'cuisine:spanish': 0.6, 'cuisine:tapas': 0.4, 'cuisine:japanese': -2, 'cuisine:ramen': -1.5, 'cuisine:indian': -2, 'cuisine:lebanese': -1.5, 'cuisine:seafood': -1.2, 'cuisine:vegan': -1 },
    swipeCount: 17, seed: 37, shares: false,
  },
  {
    id: 'noah', name: 'Noah', color: '#2F6FDB', avatar: 'olive+moustache', diets: [], allergies: [], tripPrefs: ['traditional', 'local'], customPrefs: [], mustHaves: [{ text: 'paella' }], budget: null,
    taste: { _bias: -0.6, 'vibe:traditional': 1.5, 'vibe:local': 1.5, 'vibe:touristy': -1.5, 'cuisine:catalan': 1.8, 'cuisine:tapas': 1.5, 'cuisine:seafood': 1.2, 'cuisine:spanish': 1, 'cuisine:pizza': -1, 'cuisine:burger': -1.5 },
    swipeCount: 36, seed: 51, shares: true,
  },
]

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffled<T>(items: T[], seed: number): T[] {
  const rnd = mulberry32(seed)
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** How many cards from the start of the deck the simulated friends have been swiping in. Keeps them on the same places as the real member. */
const FRIENDS_POOL = 60

/**
 * The order of the swipe deck, the same for everyone on the trip: places within a short walk of the stay first,
 * then the wider area, then the rest of the city. Inside each band the order is a fixed shuffle.
 * With hundreds of places this keeps the first cards relevant and makes the group swipe on the same ones.
 */
export function deckOrder(restaurants: Restaurant[], features: Record<string, Features>): Restaurant[] {
  // `near` is 1 at the stay and 0 from 2.5 km on: 0.4 is about 1.5 km, a 20 minute walk
  const band = (r: Restaurant) => {
    const near = features[r.id]?.near ?? 0
    return near >= 0.4 ? 0 : near > 0 ? 1 : 2
  }
  const order = shuffled(restaurants, 7)
  return [0, 1, 2].flatMap((b) => order.filter((r) => band(r) === b))
}

/** The cards one simulated friend goes through, in their own order: first the start of the shared deck, then the rest. */
function cardsFor(p: Persona, restaurants: Restaurant[], features: Record<string, Features>): Restaurant[] {
  const deck = deckOrder(restaurants, features)
  return [...shuffled(deck.slice(0, FRIENDS_POOL), p.seed), ...deck.slice(FRIENDS_POOL)]
}

/**
 * More swipes for a simulated member, as if a nudge made them pick up their phone.
 * Continues in the member's own card order and gives the same result on every run.
 */
export function moreSwipes(
  memberId: string,
  restaurants: Restaurant[],
  features: Record<string, Features>,
  seen: string[],
  count: number,
): Swipe[] {
  const p = PERSONAS.find((x) => x.id === memberId)
  if (!p) return []
  const rnd = mulberry32(p.seed * 104729 + seen.length)
  return cardsFor(p, restaurants, features)
    .filter((r) => !seen.includes(r.id))
    .slice(0, count)
    .map((r) => ({ restaurantId: r.id, liked: score(p.taste, features[r.id]) + (rnd() - 0.5) * 0.3 > 0.5 }))
}

/** The other group members, with the same swipes on every run. */
export function simulatedMembers(restaurants: Restaurant[], features: Record<string, Features>): Member[] {
  return PERSONAS.map((p) => {
    const rnd = mulberry32(p.seed * 7919)
    const seen = cardsFor(p, restaurants, features).slice(0, p.swipeCount)
    const swipes: Swipe[] = seen.map((r) => ({
      restaurantId: r.id,
      // a little noise: people do not swipe perfectly in line with their taste
      liked: score(p.taste, features[r.id]) + (rnd() - 0.5) * 0.3 > 0.5,
    }))
    return {
      id: p.id, name: p.name, color: p.color, avatar: p.avatar, diets: p.diets, allergies: p.allergies,
      tripPrefs: p.tripPrefs, customPrefs: p.customPrefs, mustHaves: p.mustHaves, budget: p.budget, swipes, muted: [], sharesReasons: p.shares, simulated: true,
    }
  })
}
