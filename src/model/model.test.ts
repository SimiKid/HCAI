import { describe, expect, it } from 'vitest'
import { VIBES, type Member, type Restaurant } from '../types'
import data from '../data/restaurants.barcelona.json'
import { deckOrder, moreSwipes, simulatedMembers } from '../data/members'
import { resolveStay } from '../data/source'
import { initialState, migrateState, startNewTrip, STATE_VERSION } from '../state'
import { CUISINE_LABEL, distanceKm, featuresOf } from './features'
import { byLead, LEAD_LABEL, LEADS, leadOf } from './booking'
import { matchText, personalFit } from './musthave'
import { confidence, learn, priorWeights, score, tasteProfile, update } from './learn'
import { conflictsFor, groupPlaces, leftToSwipe, rankGroup, swipeOn, whyEmpty, type Ranked } from './rank'
import { matchLevel, ownFitReasons, rankWithout, reasonsFor, sharedReasons, swipeEffect } from './explain'
import { tableMatch } from './match'

const restaurants = data as Restaurant[]
const hotel = { latitude: 41.3833, longitude: 2.1767 }
const features = Object.fromEntries(restaurants.map((r) => [r.id, featuresOf(r, hotel)]))
const byType = (t: string) => restaurants.filter((r) => r.primaryType === t)
const member = (over: Partial<Member>): Member => ({
  id: 'x', name: 'X', color: '#000', avatar: '', diets: [], allergies: [], tripPrefs: [], mustPrefs: [], wishes: [], budget: null, swipes: [], muted: [], sharesReasons: false, simulated: false, ...over,
})

describe('data', () => {
  it('has 400 restaurants with photos, a rating and a review count', () => {
    expect(restaurants).toHaveLength(400)
    expect(new Set(restaurants.map((r) => r.id)).size).toBe(400)
    for (const r of restaurants) {
      expect(r.photos.length).toBeGreaterThanOrEqual(2)
      for (const p of r.photos) expect(p.src).toMatch(/^\/photos\//)
      expect(new Set(r.photos.map((p) => p.src)).size).toBe(r.photos.length)
      expect(r.rating).toBeGreaterThanOrEqual(4)
      expect(r.userRatingCount).toBeGreaterThan(0)
      expect(CUISINE_LABEL[r.primaryType]).toBeTruthy()
    }
  })

  it('covers the whole city, not only the centre', () => {
    expect(new Set(restaurants.map((r) => r.neighbourhood)).size).toBeGreaterThan(40)
    const far = restaurants.filter((r) => distanceKm(hotel, r.location) > 3)
    expect(far.length).toBeGreaterThan(100)
  })
})

describe('learning', () => {
  it('a like raises and a skip lowers the score of that place', () => {
    const x = features[byType('pizza')[0].id]
    const before = score({}, x)
    expect(score(update({}, x, true), x)).toBeGreaterThan(before)
    expect(score(update({}, x, false), x)).toBeLessThan(before)
  })

  it('likes carry over to similar places', () => {
    const [a, b] = byType('pizza')
    const swipes = [{ restaurantId: a.id, liked: true }, { restaurantId: byType('japanese')[0].id, liked: false }]
    const w = learn([], swipes, features)
    expect(score(w, features[b.id])).toBeGreaterThan(score(w, features[byType('japanese')[1].id]))
  })

  it('trip preferences set the starting point before any swipe', () => {
    const w = priorWeights(['treat'])
    const cheap = restaurants.find((r) => r.priceLevel === 1)!
    const pricey = restaurants.find((r) => r.priceLevel === 4)!
    expect(score(w, features[pricey.id])).toBeGreaterThan(score(w, features[cheap.id]))
  })

  it('one swipe never flips a strong preference', () => {
    const x = features[byType('tapas')[0].id]
    let w = {}
    for (let i = 0; i < 10; i++) w = update(w, x, true)
    expect(score(update(w, x, false), x)).toBeGreaterThan(0.5)
  })

  it('a muted taste is forgotten', () => {
    const a = byType('pizza')[0]
    const w = learn([], [{ restaurantId: a.id, liked: true }], features, ['cuisine:pizza'])
    expect(w['cuisine:pizza']).toBeUndefined()
  })

  it('confidence grows with the number of swipes', () => {
    expect(confidence(3).level).toBe('low')
    expect(confidence(12).level).toBe('medium')
    expect(confidence(30).level).toBe('high')
  })
})

describe('group ranking', () => {
  const a = member({ id: 'a' })
  const b = member({ id: 'b' })
  const weights = { a: { 'cuisine:pizza': 3 }, b: { 'cuisine:tapas': 3 } }

  it('the group score is the plain average of the member scores', () => {
    const { ranked } = rankGroup({ restaurants, members: [a, b], weights, features })
    for (const r of ranked) {
      expect(r.groupScore).toBeCloseTo((r.memberScores.a + r.memberScores.b) / 2, 10)
    }
  })

  it('swipe count gives no extra weight', () => {
    // swipes on a place outside the list: only their number differs, not what is known about these places
    const heavy = member({ id: 'a', swipes: Array(40).fill({ restaurantId: 'somewhere-else', liked: true }) })
    const one = rankGroup({ restaurants, members: [a, b], weights, features }).ranked.map((r) => r.restaurant.id)
    const two = rankGroup({ restaurants, members: [heavy, b], weights, features }).ranked.map((r) => r.restaurant.id)
    expect(two).toEqual(one)
  })

  it('a diet or allergy removes the place for the whole group', () => {
    const veg = member({ id: 'b', diets: ['vegetarian'], allergies: ['nuts'] })
    const { ranked, blocked } = rankGroup({ restaurants, members: [a, veg], weights, features })
    expect(blocked.length).toBeGreaterThan(0)
    expect(ranked.length + blocked.length).toBe(restaurants.length)
    for (const r of ranked) expect(conflictsFor(r.restaurant, veg)).toHaveLength(0)
  })

  it('the people filter changes the order', () => {
    const both = rankGroup({ restaurants, members: [a, b], weights, features }).ranked[0].restaurant
    const onlyA = rankGroup({ restaurants, members: [a], weights, features }).ranked[0].restaurant
    expect(onlyA.primaryType).toBe('pizza')
    expect(['pizza', 'tapas']).toContain(both.primaryType)
  })

  it('a pin puts one place on top and nothing else moves', () => {
    const plain = rankGroup({ restaurants, members: [a, b], weights, features }).ranked
    const last = plain[plain.length - 1].restaurant.id
    const pinned = rankGroup({ restaurants, members: [a, b], weights, features, pinnedId: last }).ranked
    expect(pinned[0].restaurant.id).toBe(last)
    expect(pinned[0].pinned).toBe(true)
    expect(pinned.slice(1).map((r) => r.restaurant.id)).toEqual(plain.slice(0, -1).map((r) => r.restaurant.id))
  })

  it('a real swipe beats the guess for that member', () => {
    const tapas = byType('tapas')[0].id
    const pizza = byType('pizza')[0].id
    // a loves pizza on paper, but skipped this pizza place and liked this tapas place
    const swiped = member({ id: 'a', swipes: [{ restaurantId: pizza, liked: false }, { restaurantId: tapas, liked: true }] })
    const { ranked } = rankGroup({ restaurants, members: [swiped, b], weights, features })
    const scoreOf = (id: string) => ranked.find((r) => r.restaurant.id === id)!.memberScores.a
    expect(scoreOf(tapas)).toBeGreaterThanOrEqual(0.9)
    expect(scoreOf(pizza)).toBeLessThanOrEqual(0.1)
    expect(matchLevel(scoreOf(tapas)).level).toBe('strong')
    expect(matchLevel(scoreOf(pizza)).level).toBe('weak')
  })

  it('knows which places are left to swipe for a member', () => {
    const vegan = member({ id: 'v', diets: ['vegan'], allergies: ['nuts'] })
    const places = groupPlaces(restaurants, [a, vegan])
    expect(places.length).toBeGreaterThan(0)
    expect(places.length).toBeLessThan(restaurants.length / 2)
    for (const r of places) expect(conflictsFor(r, vegan)).toHaveLength(0)
    expect(leftToSwipe(a, places)).toBe(places.length)
    const done = member({ id: 'a', swipes: places.map((r) => ({ restaurantId: r.id, liked: true })) })
    expect(leftToSwipe(done, places)).toBe(0)
    expect(swipeOn(done, places[0].id)).toBe(true)
    expect(swipeOn(a, places[0].id)).toBeNull()
  })

  it('a boost re-ranks without touching the learned weights', () => {
    const { ranked } = rankGroup({ restaurants, members: [a], weights, features, boost: { 'price:high': 8 } })
    expect(ranked[0].restaurant.priceLevel).toBeGreaterThanOrEqual(3)
    expect(weights.a).toEqual({ 'cuisine:pizza': 3 })
  })
})

describe('fairness rule', () => {
  it('nobody left unhappy ranks by the least happy member', () => {
    const a = member({ id: 'a' })
    const b = member({ id: 'b' })
    const weights = { a: { 'cuisine:pizza': 4 }, b: { 'cuisine:pizza': -4, 'cuisine:tapas': 0.5 } }
    const base = { restaurants, members: [a, b], weights, features }
    const misery = rankGroup({ ...base, rule: 'least-misery' }).ranked
    for (const r of misery) expect(r.groupScore).toBeCloseTo(Math.min(r.memberScores.a, r.memberScores.b), 10)
    expect(misery[0].restaurant.primaryType).not.toBe('pizza')
  })
})

describe('asking why', () => {
  it('a like "because of the vibe" teaches the vibe, and nothing else on the card', () => {
    const r = byType('tapas')[0]
    const plain = learn([], [{ restaurantId: r.id, liked: true }], features)
    const vibe = learn([], [{ restaurantId: r.id, liked: true, because: 'vibe' }], features)
    const v = `vibe:${r.sample.vibes[0]}`
    expect(vibe[v]).toBeGreaterThan(plain[v])
    expect(plain['cuisine:tapas']).toBeGreaterThan(0)
    expect(vibe['cuisine:tapas']).toBeUndefined()
  })
})

describe('feedback after a swipe', () => {
  const r = byType('tapas')[0]
  const x = features[r.id]

  it('names only what the profile now shows as a like', () => {
    const before = {}
    const after = learn([], [{ restaurantId: r.id, liked: true, because: 'food' }], features)
    const named = swipeEffect(before, after, true)
    expect(named).toContain('cuisine:tapas')
    const chips = tasteProfile(after).filter((t) => t.weight > 0).map((t) => t.feature)
    for (const f of named) expect(chips).toContain(f)
  })

  it('stays silent when a like does not turn a skip into a like', () => {
    const before = { 'cuisine:tapas': -3 }
    const after = update(before, x, true)
    expect(after['cuisine:tapas']).toBeGreaterThan(before['cuisine:tapas'])
    expect(swipeEffect(before, after, true)).not.toContain('cuisine:tapas')
  })

  it('names skips after a skip, never likes', () => {
    const before = {}
    const after = learn([], [{ restaurantId: r.id, liked: false, because: 'food' }], features)
    expect(swipeEffect(before, after, false)).toContain('cuisine:tapas')
    expect(swipeEffect(before, after, true)).toEqual([])
  })
})

describe('privacy in the group', () => {
  it('names only the viewer and members who share, and counts the rest', () => {
    const x = features[byType('pizza')[0].id]
    const me = member({ id: 'me' })
    const open = member({ id: 'o', sharesReasons: true })
    const shy1 = member({ id: 's1', name: 'Shy' })
    const shy2 = member({ id: 's2', name: 'Shyer' })
    const w = { 'cuisine:pizza': 2 }
    const out = sharedReasons([me, open, shy1, shy2], { me: w, o: w, s1: w, s2: w }, x, 'me')
    expect(out.named.map((n) => n.member.id)).toEqual(['me', 'o'])
    expect(out.summary).toEqual(['Two people like pizza'])
    expect(out.summary.join(' ')).not.toMatch(/Shy/)
  })
})

describe('table match', () => {
  const place = restaurants[0].id
  const like = { restaurantId: place, liked: true }
  const skip = { restaurantId: place, liked: false }

  it('needs two other likes and no skip', () => {
    const a = member({ id: 'a', swipes: [like] })
    const b = member({ id: 'b', swipes: [like] })
    const c = member({ id: 'c' })
    const me = member({ id: 'me', swipes: [like] })
    const match = tableMatch(place, 'me', [me, a, b, c])
    expect(match?.fans.map((m) => m.id)).toEqual(['a', 'b'])
    expect(match?.unseen.map((m) => m.id)).toEqual(['c'])
    expect(tableMatch(place, 'me', [me, a, c])).toBeNull()
    expect(tableMatch(place, 'me', [me, a, b, member({ id: 'd', swipes: [skip] })])).toBeNull()
  })

  it('the latest swipe on a place counts', () => {
    const a = member({ id: 'a', swipes: [like] })
    const changed = member({ id: 'b', swipes: [skip, like] })
    expect(tableMatch(place, 'me', [a, changed])?.fans).toHaveLength(2)
  })
})

describe('explanations', () => {
  it('names the features that moved the score', () => {
    const x = features[byType('pizza')[0].id]
    const reasons = reasonsFor({ 'cuisine:pizza': 2, 'price:low': -1 }, x)
    expect(reasons[0]).toMatchObject({ feature: 'cuisine:pizza', positive: true, text: 'likes pizza' })
  })

  it('never puts a number in the match label', () => {
    for (const s of [0.1, 0.5, 0.6, 0.9]) expect(matchLevel(s).label).not.toMatch(/\d/)
  })

  it('counterfactual rank drops the member', () => {
    const a = member({ id: 'a' })
    const b = member({ id: 'b' })
    const weights = { a: { 'cuisine:pizza': 3 }, b: { 'cuisine:pizza': -3 } }
    const input = { restaurants, members: [a, b], weights, features }
    const pizza = byType('pizza')[0].id
    expect(rankWithout(input, pizza, 'b')!).toBeLessThanOrEqual(3)
  })
})

describe('simulated members', () => {
  it('are the same on every run and have different swipe counts', () => {
    const one = simulatedMembers(restaurants, features)
    const two = simulatedMembers(restaurants, features)
    expect(one).toEqual(two)
    expect(one.map((m) => m.swipes.length)).toEqual([28, 9, 17, 36])
    for (const m of one) {
      const likes = m.swipes.filter((s) => s.liked).length
      expect(likes).toBeGreaterThan(0)
      expect(likes).toBeLessThan(m.swipes.length)
    }
  })

  it('the deck starts near the stay and the friends swipe on its first cards', () => {
    const deck = deckOrder(restaurants, features)
    expect(deck).toHaveLength(restaurants.length)
    const km = deck.map((r) => distanceKm(hotel, r.location))
    expect(Math.max(...km.slice(0, 30))).toBeLessThan(Math.min(...km.slice(-30)))
    const start = new Set(deck.slice(0, 60).map((r) => r.id))
    for (const m of simulatedMembers(restaurants, features)) for (const s of m.swipes) expect(start.has(s.restaurantId)).toBe(true)
  })

  it('a nudge adds new places only and is the same on every run', () => {
    const jonas = simulatedMembers(restaurants, features)[1]
    const seen = jonas.swipes.map((s) => s.restaurantId)
    const more = moreSwipes(jonas.id, restaurants, features, seen, 12)
    expect(more).toHaveLength(12)
    expect(more.some((s) => seen.includes(s.restaurantId))).toBe(false)
    expect(moreSwipes(jonas.id, restaurants, features, seen, 12)).toEqual(more)
    expect(moreSwipes('nobody', restaurants, features, [], 12)).toEqual([])
  })
})

const byName = (name: string) => restaurants.find((r) => r.displayName === name)!

describe('sample data for round 1', () => {
  it('every place has a short top review, two or three vibe tags, dishes and booking info', () => {
    for (const r of restaurants) {
      expect(r.sample.topReview.text.length).toBeLessThanOrEqual(120)
      expect(r.sample.topReview.rating).toBeGreaterThanOrEqual(1)
      expect(r.sample.vibes.length).toBeGreaterThanOrEqual(2)
      expect(r.sample.vibes.length).toBeLessThanOrEqual(3)
      for (const v of r.sample.vibes) expect(VIBES).toContain(v)
      expect(r.sample.dishes.length).toBeGreaterThan(0)
    }
  })

  it('walk-in info agrees with the table times', () => {
    for (const r of restaurants) {
      const up = r.sample.reservation.walkInUpTo
      expect(r.sample.booking.walkIn).toBe(up >= 4 ? 'easy' : up >= 2 ? 'sometimes' : 'rare')
      if (r.priceLevel === 4) expect(r.sample.booking.bookAhead).toBe('before-trip')
    }
  })
})

describe('how early to book', () => {
  it('every place has one of four lead times, and easy walk-ins need no booking', () => {
    for (const r of restaurants) {
      const lead = leadOf(r)
      expect(LEADS).toContain(lead)
      if (r.sample.booking.walkIn === 'easy') expect(lead).toBe('walk-in')
      else expect(lead).toBe(r.sample.booking.bookAhead)
    }
    expect(Object.values(LEAD_LABEL)).toEqual(['Walk in', 'Book the same day', 'Book a day ahead', 'Book before you go'])
  })

  const sims = simulatedMembers(restaurants, features)
  const weights = Object.fromEntries(sims.map((m) => [m.id, learn(m.tripPrefs, m.swipes, features)]))
  const base = { restaurants, members: sims, weights, features }

  it('the group ranking is by taste only and every place carries its lead time', () => {
    const { ranked } = rankGroup(base)
    const scores = ranked.map((x) => x.groupScore)
    expect(scores).toEqual([...scores].sort((a, b) => b - a))
    for (const x of ranked) expect(x.lead).toBe(leadOf(x.restaurant))
  })

  it('book early first: earliest lead time first, the group order kept inside each group', () => {
    const { ranked } = rankGroup(base)
    const groups = byLead(ranked)
    const order = groups.map((g) => LEADS.indexOf(g.lead))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(groups[0].lead).toBe('before-trip')
    // nothing hidden, nothing twice
    expect(groups.flatMap((g) => g.items).length).toBe(ranked.length)
    for (const g of groups) {
      const pos = g.items.map((x) => ranked.indexOf(x))
      expect(pos).toEqual([...pos].sort((a, b) => a - b))
      expect(g.items.every((x) => x.lead === g.lead)).toBe(true)
    }
  })

  it('a pin stays on top of the group ranking', () => {
    const last = rankGroup(base).ranked.at(-1)!
    const { ranked } = rankGroup({ ...base, pinnedId: last.restaurant.id })
    expect(ranked[0].restaurant.id).toBe(last.restaurant.id)
    expect(ranked[0].pinned).toBe(true)
  })
})

describe('private must-haves', () => {
  it('matches the typed word, related words and dishes, whole words only', () => {
    expect(matchText(byName('Morralet'), 'paella')).toBe('paella')
    expect(matchText(byName('Enjoy Vegan'), 'I want a real Paëlla!')).toBe('paella')
    expect(matchText(byName('Botafumeiro'), 'paella')).toBe('rice')
    expect(matchText(byName('Passadís del Pep'), 'paella')).toBe('seafood')
    expect(matchText(byName('Alain Pizza'), 'paella')).toBeNull()
    expect(matchText(byName('Kuyi'), 'sushi')).toBe('sushi')
    expect(matchText(byName('Kuyi'), 'the')).toBeNull()
  })

  const me = member({ id: 'me', wishes: [{ text: 'paella', must: false }] })
  const other = member({ id: 'o' })
  const paella = byName('Morralet')
  const ranked = (ms: Member[]) => rankGroup({ restaurants, members: ms, weights: { me: {}, o: {} }, features }).ranked
  const find = (list: Ranked[], id: string) => list.find((x) => x.restaurant.id === id)!

  it('a matched must-have clearly raises that member score, and only theirs', () => {
    const plain = find(ranked([member({ id: 'me' }), other]), paella.id)
    const boosted = find(ranked([me, other]), paella.id)
    expect(boosted.memberScores.me).toBeGreaterThan(plain.memberScores.me + 0.15)
    expect(boosted.memberScores.o).toBe(plain.memberScores.o)
  })

  it('a real skip still beats the must-have', () => {
    const skipped = member({ id: 'me', wishes: [{ text: 'paella', must: false }], swipes: [{ restaurantId: paella.id, liked: false }] })
    expect(find(ranked([skipped, other]), paella.id).memberScores.me).toBeLessThan(0.15)
  })

  it('a place above the budget scores lower for that member', () => {
    const pricey = restaurants.find((r) => r.priceLevel === 4)!
    const tight = member({ id: 'me', budget: { maxPriceLevel: 2, must: false } })
    expect(find(ranked([tight, other]), pricey.id).memberScores.me).toBeLessThan(find(ranked([member({ id: 'me' }), other]), pricey.id).memberScores.me)
    expect(personalFit(pricey, tight).overBudget).toBe(true)
  })

  const isIn = (ms: Member[], id: string) => ranked(ms).some((x) => x.restaurant.id === id)

  it('a Must wish removes places without it for the whole group, a Prefer wish only moves them', () => {
    const pizza = byName('Alain Pizza')
    expect(isIn([me, other], pizza.id)).toBe(true)
    const strict = member({ id: 'me', wishes: [{ text: 'paella', must: true }] })
    expect(isIn([strict, other], pizza.id)).toBe(false)
    expect(isIn([strict, other], paella.id)).toBe(true)
    const { blocked } = rankGroup({ restaurants: [pizza], members: [strict, other], weights: { me: {}, o: {} }, features })
    expect(blocked[0].conflicts).toEqual([{ memberId: 'me', kind: 'wish', what: 'paella' }])
  })

  it('a diet is a Must unless the member switches it to Prefer, then it only lowers their score', () => {
    const noVeg = restaurants.find((r) => !r.sample.dietOptions.includes('vegetarian') && r.sample.allergens.length === 0)!
    const strictVeg = member({ id: 'me', diets: ['vegetarian'] })
    const softVeg = member({ id: 'me', diets: ['vegetarian'], preferDiets: ['vegetarian'] })
    expect(isIn([strictVeg, other], noVeg.id)).toBe(false)
    expect(isIn([softVeg, other], noVeg.id)).toBe(true)
    expect(find(ranked([softVeg, other]), noVeg.id).memberScores.me).toBeLessThan(find(ranked([member({ id: 'me' }), other]), noVeg.id).memberScores.me)
  })

  it('an allergy always removes the place', () => {
    const nutty = restaurants.find((r) => r.sample.allergens.includes('nuts'))!
    expect(isIn([member({ id: 'me', allergies: ['nuts'] }), other], nutty.id)).toBe(false)
  })

  it('a Must budget removes pricier places for the group, a Prefer budget keeps them', () => {
    const pricey = restaurants.find((r) => r.priceLevel === 4 && r.sample.allergens.length === 0)!
    expect(isIn([member({ id: 'me', budget: { maxPriceLevel: 2, must: true } }), other], pricey.id)).toBe(false)
    expect(isIn([member({ id: 'me', budget: { maxPriceLevel: 2, must: false } }), other], pricey.id)).toBe(true)
  })

  it('a Must mood keeps only places with that vibe', () => {
    const notLocal = restaurants.find((r) => !r.sample.vibes.includes('local'))!
    expect(isIn([member({ id: 'me', tripPrefs: ['local'], mustPrefs: ['local'] }), other], notLocal.id)).toBe(false)
  })

  it('a member ranked without their taste (still swiping) keeps their Musts', () => {
    const nutty = restaurants.find((r) => r.sample.allergens.includes('nuts'))!
    const waiting = member({ id: 'me', allergies: ['nuts'] })
    const { ranked: list } = rankGroup({ restaurants: [nutty], members: [other], vetoBy: [other, waiting], weights: { o: {} }, features })
    expect(list).toHaveLength(0)
  })

  it('an empty list names two members\' musts that never meet, or one that rules out everything', () => {
    const pizza = byName('Alain Pizza')
    const pool = [pizza, paella]
    const wantsPizza = member({ id: 'me', wishes: [{ text: 'pizza', must: true }] })
    const wantsPaella = member({ id: 'o', wishes: [{ text: 'paella', must: true }] })
    expect(rankGroup({ restaurants: pool, members: [wantsPizza, wantsPaella], weights: { me: {}, o: {} }, features }).ranked).toHaveLength(0)
    const why = whyEmpty(pool, [wantsPizza, wantsPaella])
    expect(why.alone).toEqual([])
    expect(why.clashes).toHaveLength(1)
    expect(why.clashes[0].map((c) => c.what).sort()).toEqual(['paella', 'pizza'])
    const sushiOnly = member({ id: 'me', wishes: [{ text: 'sushi', must: true }] })
    expect(whyEmpty(pool, [sushiOnly, other]).alone).toEqual([{ memberId: 'me', kind: 'wish', what: 'sushi' }])
  })

  it('the swipe deck only drops places someone cannot eat at, never places a wish rules out', () => {
    const strict = member({ id: 'me', wishes: [{ text: 'paella', must: true }], budget: { maxPriceLevel: 1, must: true } })
    expect(groupPlaces(restaurants, [strict, other])).toHaveLength(restaurants.length)
  })

  it('the viewer sees their own must-have, never anyone else\'s, even from a member who shares reasons', () => {
    const sharer = member({ id: 'noah', name: 'Noah', sharesReasons: true, wishes: [{ text: 'paella', must: false }] })
    const quiet = member({ id: 'elif', name: 'Elif', wishes: [{ text: 'paella', must: false }] })
    const viewer = member({ id: 'me', wishes: [{ text: 'paella', must: false }] })
    const w = { me: {}, noah: { 'cuisine:spanish': 2 }, elif: { 'cuisine:spanish': 2 } }
    const asViewer = sharedReasons([viewer, sharer, quiet], w, features[paella.id], 'me', paella)
    expect(asViewer.named.find((n) => n.member.id === 'me')!.reasons[0].text).toContain('you wanted')
    const asOther = sharedReasons([member({ id: 'me' }), sharer, quiet], w, features[paella.id], 'me', paella)
    const all = JSON.stringify([asOther.named.map((n) => n.reasons), asOther.summary])
    expect(all).not.toContain('must-have')
    expect(all).not.toContain('paella')
    expect(ownFitReasons(paella, member({ id: 'me' }))).toEqual([])
  })
})

describe('where the group stays', () => {
  it('a custom stay keeps its label and position, and walking distance starts there', () => {
    const r = byName('Botafumeiro')
    const stay = resolveStay({ kind: 'custom', label: 'Airbnb on Carrer Gran', latitude: r.location.latitude, longitude: r.location.longitude })
    expect(stay.label).toBe('Airbnb on Carrer Gran')
    expect(distanceKm(stay, r.location)).toBeLessThan(0.001)
    expect(featuresOf(r, stay).near).toBeCloseTo(1)
    const far = resolveStay({ kind: 'area', id: 'barceloneta' })
    expect(featuresOf(r, far).near).toBeLessThan(featuresOf(r, stay).near)
  })

  it('an unknown area falls back to the first preset', () => {
    expect(resolveStay({ kind: 'area', id: 'nowhere' }).label).toBe('Barri Gòtic')
    expect(resolveStay(undefined).label).toBe('Barri Gòtic')
  })
})

describe('saved state', () => {
  it('moves an old saved state to the new shape', () => {
    const old = {
      stage: 'app', name: 'Ana', trip: { code: 'BCN-AAAA', role: 'owner', hotelId: 'born', from: '2026-11-20', to: '2026-11-23', prefs: ['budget', 'top', 'local'] },
      muted: { me: ['vibe:fancy', 'near'] }, swipes: { me: [{ restaurantId: 'x', liked: true }] }, rule: 'least-misery',
    }
    const s = migrateState(old)
    expect(s.trip.stay).toEqual({ kind: 'area', id: 'born' })
    expect(s.personal.me).toEqual({ prefs: ['local'], mustPrefs: [], wishes: [], budget: { maxPriceLevel: 2, must: false } })
    expect(s.muted.me).toEqual(['vibe:posh', 'near'])
    expect('when' in s).toBe(false)
    expect('seenDashboard' in s).toBe(false)
    expect(s.bookEarly).toBe(false)
    expect(s.swipeView).toBe('cards')
    expect(s.pastTrips).toEqual([])
    expect(s.rule).toBe('least-misery')
    expect(s.swipes.me).toHaveLength(1)
    expect(s.v).toBe(STATE_VERSION)
  })

  it('v5 must-haves and own preferences come back as Prefer wishes', () => {
    const v5 = { ...initialState, v: 5, diets: ['vegan'], preferDiets: ['halal'], personal: { me: { prefs: ['near'], mustPrefs: ['near'], customPrefs: ['cosy'], mustHaves: [{ text: 'paella' }, { text: 'Cosy' }], budget: { maxPriceLevel: 3 } } } }
    const s = migrateState(JSON.parse(JSON.stringify(v5)))
    expect(s.personal.me).toEqual({ prefs: ['near'], mustPrefs: [], wishes: [{ text: 'paella', must: false }, { text: 'Cosy', must: false }], budget: { maxPriceLevel: 3, must: false } })
    // a Prefer diet the member does not have is dropped
    expect(s.preferDiets).toEqual([])
    expect(migrateState({ ...v5, tourSeen: ['swipe', 'nope'] }).tourSeen).toEqual(['swipe'])
    expect(s.v).toBe(STATE_VERSION)
  })

  it('survives garbage and keeps a current state as it is', () => {
    expect(migrateState('nonsense')).toEqual(initialState)
    expect(migrateState({ swipeView: 'grid' }).swipeView).toBe('cards')
    expect(migrateState({ stage: 42, trip: null, when: 'never', night: 7, pastTrips: 'x' }).stage).toBe('welcome')
    const custom = {
      ...initialState, bookEarly: true, swipeView: 'list' as const,
      trip: { ...initialState.trip, stay: { kind: 'custom' as const, label: 'Hostel', latitude: 41.39, longitude: 2.17 } },
      pastTrips: [{ code: 'BCN-OLD1', stay: { kind: 'area' as const, id: 'born' }, from: '2026-05-01', to: '2026-05-03' }],
    }
    expect(migrateState(JSON.parse(JSON.stringify(custom)))).toEqual(custom)
  })

  it('a v3 state with a booking mode and a night loads and keeps everything else', () => {
    const v3 = { ...initialState, v: 3, stage: 'app', name: 'Ana', when: 'now', night: '2026-11-21', seenDashboard: true, trip: { ...initialState.trip, code: 'BCN-AAAA' } }
    const s = migrateState(JSON.parse(JSON.stringify(v3)))
    expect(s.stage).toBe('app')
    expect(s.name).toBe('Ana')
    expect(s.trip.code).toBe('BCN-AAAA')
    expect(s.v).toBe(STATE_VERSION)
    expect(Object.keys(s).sort()).toEqual(Object.keys(initialState).sort())
  })

  it('a new trip keeps the profile, lists the old trip and starts fresh', () => {
    const before = {
      ...initialState, stage: 'app' as const, name: 'Ana', diets: ['vegan' as const], avatar: 'pizza', share: { me: true }, muted: { me: ['near'] },
      trip: { code: 'BCN-AAAA', role: 'owner' as const, stay: { kind: 'area' as const, id: 'born' }, from: '2026-11-20', to: '2026-11-23' },
      personal: { me: { prefs: ['local' as const], mustPrefs: [], wishes: [{ text: 'paella', must: false }], budget: null } },
      swipes: { me: [{ restaurantId: 'x', liked: true }] }, pin: { restaurantId: 'x', by: 'me' }, rule: 'least-misery' as const,
    }
    const s = { ...before, ...startNewTrip(before) }
    expect(s.stage).toBe('trip')
    expect([s.name, s.diets, s.avatar, s.share, s.muted]).toEqual([before.name, before.diets, before.avatar, before.share, before.muted])
    expect(s.pastTrips).toEqual([{ code: 'BCN-AAAA', stay: { kind: 'area', id: 'born' }, from: '2026-11-20', to: '2026-11-23' }])
    expect(s.trip).toEqual(initialState.trip)
    expect([s.personal, s.swipes, s.pin, s.rule]).toEqual([{}, {}, null, 'average'])
  })
})
