import type { Features, Member, Restaurant, Weights } from '../types'
import { BIAS, featurePhrase } from './features'
import { TASTE_THRESHOLD } from './learn'
import { rankGroup, type Conflict, type RankInput } from './rank'
import { personalFit } from './musthave'

export interface Reason {
  feature: string
  text: string
  positive: boolean
}

export function reasonsFor(w: Weights, x: Features, max = 2, you = false): Reason[] {
  return Object.keys(x)
    .filter((f) => f !== BIAS)
    .map((f) => ({ feature: f, c: (w[f] ?? 0) * x[f] }))
    .filter((r) => Math.abs(r.c) >= 0.15)
    .sort((a, b) => Math.abs(b.c) - Math.abs(a.c))
    .slice(0, max)
    .map(({ feature, c }) => ({
      feature,
      positive: c > 0,
      text: featurePhrase(feature, you)[c > 0 ? 0 : 1],
    }))
}

/**
 * What one swipe changed in the member's taste, as feature names.
 * After a like: the features that got stronger and now count as a like.
 * After a skip: the features that got weaker and now count as a skip.
 * Uses the same threshold as the taste chips in Profile, so the two never disagree.
 * Empty when the swipe did not move anything over that threshold.
 */
export function swipeEffect(before: Weights, after: Weights, liked: boolean, max = 2): string[] {
  return Object.keys(after)
    .filter((f) => f !== BIAS)
    .map((f) => ({ f, now: after[f], change: after[f] - (before[f] ?? 0) }))
    .filter(({ now, change }) => (liked ? change > 0 && now >= TASTE_THRESHOLD : change < 0 && now <= -TASTE_THRESHOLD))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, max)
    .map(({ f }) => f)
}

export type MatchLevel = 'strong' | 'good' | 'mixed' | 'weak'

// @hcai XAI-10 Scores are shown as words and bar lengths, the raw number never reaches the screen
export function matchLevel(score: number): { level: MatchLevel; label: string } {
  if (score >= 0.72) return { level: 'strong', label: 'Strong match' }
  if (score >= 0.56) return { level: 'good', label: 'Good match' }
  if (score >= 0.42) return { level: 'mixed', label: 'Mixed' }
  return { level: 'weak', label: 'Weak match' }
}

export function rankWithout(input: RankInput, restaurantId: string, memberId: string): number | null {
  const members = input.members.filter((m) => m.id !== memberId)
  if (members.length === 0) return null
  const { ranked } = rankGroup({ ...input, members, vetoBy: input.vetoBy?.filter((m) => m.id !== memberId), pinnedId: null })
  const i = ranked.findIndex((r) => r.restaurant.id === restaurantId)
  return i < 0 ? null : i + 1
}

/**
 * What a place means for the viewer's own private trip settings: matched wishes (Must or Prefer), a Prefer diet the
 * place lacks, over a Prefer budget. Call it only with the viewer, never for another member.
 */
export function ownFitReasons(r: Restaurant, viewer: Member): Reason[] {
  const fit = personalFit(r, viewer)
  return [
    ...fit.wishes.map((m) => ({ feature: 'must-have', positive: true, text: m.must ? `has your must "${m.text}"` : `has "${m.text}", which you wanted` })),
    ...fit.dietMisses.map((d) => ({ feature: 'diet', positive: false, text: `lists no ${d} option, which you prefer` })),
    ...(fit.overBudget ? [{ feature: 'budget', positive: false, text: 'is above your budget' }] : []),
  ]
}

const MOOD_WORDS: Record<string, string> = { traditional: 'traditional places', trendy: 'trendy places', local: 'places locals go to' }

/** A Must in a few words, for Charles and the list of hidden places: "vegetarian food", "no nuts", "paella", "up to $$". */
export function mustLabel(c: Pick<Conflict, 'kind' | 'what'>): string {
  switch (c.kind) {
    case 'diet': return `${c.what} food`
    case 'allergy': return `no ${c.what}`
    case 'wish': return `"${c.what}"`
    case 'mood': return MOOD_WORDS[c.what] ?? c.what
    case 'budget': return `up to ${'$'.repeat(Number(c.what))}`
  }
}

/** A Must as what someone needs, for Charles's sentence: "need vegetarian food" (you), "needs vegetarian food" (someone else). */
export function mustVerb(c: Pick<Conflict, 'kind' | 'what'>, you: boolean): string {
  switch (c.kind) {
    case 'diet': return `${you ? 'need' : 'needs'} ${c.what} food`
    case 'allergy': return `can't have ${c.what}`
    case 'wish': return `must have "${c.what}"`
    case 'mood': return `only ${you ? 'want' : 'wants'} ${MOOD_WORDS[c.what] ?? c.what}`
    case 'budget': return `must stay at ${'$'.repeat(Number(c.what))} or less`
  }
}

// a failed Must says what it is and only whether it is the viewer's own: "you" or "someone in the group", never a name
/** Why a place is hidden, for the viewer: "no vegetarian food, a must for someone in the group". */
export function conflictLine(c: Conflict, viewerId: string): string {
  const whom = c.memberId === viewerId ? 'you' : 'someone in the group'
  switch (c.kind) {
    case 'diet': return `no ${c.what} option, a must for ${whom}`
    case 'allergy': return `${c.what} hard to avoid, a problem for ${whom}`
    case 'wish': return `no "${c.what}", a must for ${whom}`
    case 'mood': return `not one of the ${MOOD_WORDS[c.what] ?? c.what}, a must for ${whom}`
    case 'budget': return `above ${'$'.repeat(Number(c.what))}, a must for ${whom}`
  }
}

export interface SharedReasons {
  /** Members whose reasons may be shown with their name: the viewer and those who opted in. */
  named: { member: Member; reasons: Reason[] }[]
  /** The other members' main reasons, counted and without names. */
  summary: string[]
}

// @hcai AMR-05 Other members' reasons are counted without names ("two people prefer cheaper places") unless they chose to share them
// Must-haves and budgets are private even for members who share: only the viewer's own show up, and only to them.
export function sharedReasons(
  members: Member[],
  weights: Record<string, Weights>,
  x: Features,
  viewerId: string,
  /** Pass the place to add the viewer's own must-have and budget lines to the viewer's reasons. */
  restaurant?: Restaurant,
): SharedReasons {
  const named: SharedReasons['named'] = []
  const counts = new Map<string, { feature: string; positive: boolean; n: number }>()
  for (const m of members) {
    const mine = m.id === viewerId
    if (mine || m.sharesReasons) {
      const taste = reasonsFor(weights[m.id] ?? {}, x, 2, m.id === 'me')
      named.push({ member: m, reasons: mine && restaurant ? [...ownFitReasons(restaurant, m), ...taste] : taste })
      continue
    }
    const top = reasonsFor(weights[m.id] ?? {}, x, 1)[0]
    if (!top) continue
    const key = `${top.feature}|${top.positive}`
    const entry = counts.get(key) ?? { feature: top.feature, positive: top.positive, n: 0 }
    entry.n++
    counts.set(key, entry)
  }
  const words = ['', 'One person', 'Two people', 'Three people', 'Four people', 'Five people']
  const summary = [...counts.values()]
    .sort((a, b) => b.n - a.n)
    .map((c) => `${words[c.n] ?? `${c.n} people`} ${featurePhrase(c.feature, c.n > 1)[c.positive ? 0 : 1]}`)
  return { named, summary }
}
