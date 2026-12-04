import type { Features, Member, Restaurant, Vibe, Weights } from '../types'
import { score } from './learn'
import { leadOf, type Lead } from './booking'
import { adjustForFit, matchText, personalFit } from './musthave'

/** A Must a place fails. `what` is the diet, the allergy, the wish's words, the mood, or the top price level. */
export interface Conflict {
  memberId: string
  kind: 'diet' | 'allergy' | 'wish' | 'mood' | 'budget'
  what: string
}

/** 'eat': only what decides whether someone can eat there at all (allergies, Must diets). 'all': every Must. */
export type MustScope = 'eat' | 'all'

export interface Ranked {
  restaurant: Restaurant
  /** The group's score, 0 to 1: the average, or the lowest member score under "nobody left unhappy". */
  groupScore: number
  memberScores: Record<string, number>
  /** The member this place works least well for. */
  lowestMemberId: string
  pinned: boolean
  conflicts: Conflict[]
  /** How early the group has to reserve it. */
  lead: Lead
}

export interface Blocked {
  restaurant: Restaurant
  conflicts: Conflict[]
}

/**
 * The member's Musts this place fails. Allergies are always a Must, diets unless the member switched them to Prefer,
 * wishes, moods and the budget only when the member made them a Must.
 */
export function conflictsFor(r: Restaurant, member: Member, scope: MustScope = 'all'): Conflict[] {
  const out: Conflict[] = []
  const prefer = member.preferDiets ?? []
  for (const d of member.diets)
    if (!prefer.includes(d) && !r.sample.dietOptions.includes(d)) out.push({ memberId: member.id, kind: 'diet', what: d })
  for (const a of member.allergies)
    if (r.sample.allergens.includes(a)) out.push({ memberId: member.id, kind: 'allergy', what: a })
  if (scope === 'eat') return out
  for (const w of member.wishes)
    if (w.must && !matchText(r, w.text)) out.push({ memberId: member.id, kind: 'wish', what: w.text })
  for (const p of member.mustPrefs ?? [])
    if (p !== 'near' && !r.sample.vibes.includes(p as Vibe)) out.push({ memberId: member.id, kind: 'mood', what: p })
  if (member.budget?.must && r.priceLevel > member.budget.maxPriceLevel)
    out.push({ memberId: member.id, kind: 'budget', what: String(member.budget.maxPriceLevel) })
  return out
}

/** The member's latest swipe on a place: true for a like, false for a skip, null when they have not swiped it. */
export function swipeOn(member: Member, restaurantId: string): boolean | null {
  // having eaten there beats a swipe on its picture
  for (const v of member.visits ?? []) if (v.restaurantId === restaurantId) return v.liked
  let liked: boolean | null = null
  for (const s of member.swipes) if (s.restaurantId === restaurantId) liked = s.liked
  return liked
}

/**
 * The places every member can eat at (allergies and Must diets). Only these reach the swipe deck. Trip wishes made a Must
 * do not shorten the deck: swipes teach taste, and two members' Musts that never meet must not leave nobody anything to swipe.
 */
export function groupPlaces(restaurants: Restaurant[], members: Member[]): Restaurant[] {
  return restaurants.filter((r) => members.every((m) => conflictsFor(r, m, 'eat').length === 0))
}

/** How many of these places the member has not swiped yet. "Don't mind" also counts as seen. Zero means there is nothing left to ask them. */
export function leftToSwipe(member: Member, places: Restaurant[]): number {
  return places.filter((r) => swipeOn(member, r.id) === null && !member.unsure?.includes(r.id)).length
}

export type GroupRule = 'average' | 'least-misery'

export interface RankInput {
  restaurants: Restaurant[]
  members: Member[]
  weights: Record<string, Weights>
  features: Record<string, Features>
  pinnedId?: string | null
  /** Extra weights for a personal re-rank, added to every included member. */
  boost?: Weights
  rule?: GroupRule
  /**
   * Whose Musts remove places, when that is not simply `members`: someone still under 8 swipes is ranked without
   * their taste, but their allergies and other Musts still count.
   */
  vetoBy?: Member[]
}

export function rankGroup({ restaurants, members, weights, features, pinnedId, boost, rule = 'average', vetoBy = members }: RankInput): {
  ranked: Ranked[]
  blocked: Blocked[]
} {
  const ranked: Ranked[] = []
  const blocked: Blocked[] = []
  for (const r of restaurants) {
    const conflicts = vetoBy.flatMap((m) => conflictsFor(r, m))
    const pinned = r.id === pinnedId
    // @hcai FAIR-10 Musts are a veto, not a taste: allergies, Must diets and any wish or budget a member made a Must remove the place for the whole group, without saying whose
    if (conflicts.length > 0 && !pinned) {
      blocked.push({ restaurant: r, conflicts })
      continue
    }
    const memberScores: Record<string, number> = {}
    let sum = 0
    let lowestMemberId = members[0]?.id ?? ''
    for (const m of members) {
      const w = boost ? addWeights(weights[m.id] ?? {}, boost) : (weights[m.id] ?? {})
      // private must-haves, free-text preferences and budget move this member's guess, never anyone else's
      const guess = adjustForFit(score(w, features[r.id]), personalFit(r, m))
      // @hcai HOR-02 A real swipe beats the guess: a place the member liked counts as a match for them and a skipped one does not, the guess only orders the rest
      const swiped = swipeOn(m, r.id)
      const s = swiped === null ? guess : swiped ? 0.9 + 0.1 * guess : 0.1 * guess
      memberScores[m.id] = s
      sum += s
      if (s < memberScores[lowestMemberId]) lowestMemberId = m.id
    }
    // @hcai FAIR-04 (trade-off) One member one vote under both rules: someone with 40 swipes counts the same as someone with 5
    // @hcai FAIR-05 The group picks its fairness rule: best on average, or nobody left unhappy (the lowest score counts)
    const groupScore = !members.length ? 0 : rule === 'average' ? sum / members.length : memberScores[lowestMemberId]
    ranked.push({ restaurant: r, groupScore, memberScores, lowestMemberId, pinned, conflicts, lead: leadOf(r) })
  }
  // taste only: how early to book is an optional second sort on top of this order, see byLead()
  ranked.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.groupScore - a.groupScore)
  return { ranked, blocked }
}

function addWeights(a: Weights, b: Weights): Weights {
  const out: Weights = { ...a }
  for (const f in b) out[f] = (out[f] ?? 0) + b[f]
  return out
}

/** Why every place in the list is gone: Musts that rule out every place alone, or two members' Musts that never meet. */
export interface WhyEmpty {
  alone: Conflict[]
  /** Pairs of Musts from two different members: each leaves some places, together none. */
  clashes: [Conflict, Conflict][]
}

// @hcai ERR-12 When the group's Musts leave no place, Charles says which Musts do it (one that rules out everything, or two members' that never meet), never whose, and offers a way out
/** Only meant for a list that came out empty: which Musts of `members` emptied `restaurants`. */
export function whyEmpty(restaurants: Restaurant[], members: Member[]): WhyEmpty {
  const key = (c: Conflict) => `${c.memberId}|${c.kind}|${c.what}`
  // every Must that fails somewhere, with the places it rules out
  const musts = new Map<string, { c: Conflict; out: Set<string> }>()
  for (const r of restaurants)
    for (const m of members)
      for (const c of conflictsFor(r, m)) {
        const e = musts.get(key(c)) ?? { c, out: new Set<string>() }
        e.out.add(r.id)
        musts.set(key(c), e)
      }
  const all = [...musts.values()]
  const alone = all.filter((e) => e.out.size === restaurants.length).map((e) => e.c)
  const some = all.filter((e) => e.out.size < restaurants.length)
  const clashes: [Conflict, Conflict][] = []
  for (let i = 0; i < some.length; i++)
    for (let j = i + 1; j < some.length; j++) {
      const [a, b] = [some[i], some[j]]
      if (a.c.memberId === b.c.memberId) continue
      if (restaurants.every((r) => a.out.has(r.id) || b.out.has(r.id))) clashes.push([a.c, b.c])
    }
  return { alone, clashes }
}

