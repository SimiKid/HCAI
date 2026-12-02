import { useMemo, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import type { LatLng, Member, Weights } from '../types'
import { useGroup, useStore } from '../store'
import { confidence } from '../model/learn'
import { ownFitReasons, sharedReasons } from '../model/explain'
import { byLead, LEAD_LABEL } from '../model/booking'
import { groupPlaces, leftToSwipe, rankGroup, swipeOn, type GroupRule, type RankInput, type Ranked } from '../model/rank'
import { InfoHeading, Segmented, Switch, listNames } from '../components/Bits'
import { RankRow } from '../components/RankRow'
import { TooEarly } from '../components/FrontRunner'
import { useNudge, WaitingSheet } from '../components/Waiting'
import { GroupTable } from '../components/GroupTable'
import { WhySheet } from '../components/WhySheet'
import { MapView } from '../components/MapView'
import { BrowseList, browsePlaces, type BrowseSort } from '../components/BrowseList'
import { PlaceSheet } from '../components/PlaceSheet'
import { distanceKm, featuresOf } from '../model/features'
import { HereChip, HereSheet, pinLabel } from '../components/HerePicker'
import { DEFAULT_WALK, nearHere } from '../model/here'
import { leadOf } from '../model/booking'
import { CardsIcon, ChevronIcon } from '../components/Icons'
import '../styles/ranking.css'

const BOOSTS: { id: string; label: string; weights: Weights }[] = [
  { id: 'cheap', label: 'Cheaper', weights: { 'price:low': 2.5, 'price:high': -2.5 } },
  { id: 'near', label: 'Closer', weights: { near: 4 } },
  { id: 'traditional', label: 'More traditional', weights: { 'vibe:traditional': 2.5 } },
  { id: 'trendy', label: 'Trendier', weights: { 'vibe:trendy': 2.5 } },
  { id: 'top', label: 'Top rated', weights: { rated: 3 } },
]

const RULE_LABEL: Record<GroupRule, string> = { average: 'Best on average', 'least-misery': 'Nobody left unhappy' }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const listStyle = { listStyle: 'none', margin: 0, padding: 0, gap: 10 } as const

export function RankingScreen({ goToSwipe }: { goToSwipe: () => void }) {
  const { state, set, restaurants } = useStore()
  const base = useGroup()
  const stay = base.hotel
  // with a pin, "near" and walking times are measured from the pin; the weights learned from swipes stay as they are
  const group = useMemo(() => state.here
    ? { ...base, hotel: state.here, features: Object.fromEntries(restaurants.map((r) => [r.id, featuresOf(r, state.here!)])) }
    : base, [base, state.here, restaurants])
  const { members, weights, features, actor } = group
  const [picking, setPicking] = useState(false)
  const dropPin = (p: LatLng) => set({ here: { ...p, label: pinLabel(p, restaurants), walkMin: state.here?.walkMin ?? DEFAULT_WALK } })
  // with a pin, only the places inside its circle are listed, ranked or shown on the map
  const nearby = useMemo(() => nearHere(restaurants, state.here), [restaurants, state.here])
  const [view, setView] = useState<'list' | 'map'>('list')
  // @hcai HCAI-02 One control says whose taste orders the list: the group's, only mine, or nobody's (Browse, every place unranked)
  const [scope, setScope] = useState<'group' | 'mine' | 'browse'>('group')
  const [sort, setSort] = useState<BrowseSort>('near')
  const [excluded, setExcluded] = useState<string[]>([])
  const [boosts, setBoosts] = useState<string[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [showBlocked, setShowBlocked] = useState(false)
  const [showRough, setShowRough] = useState(false)
  const [showRule, setShowRule] = useState(false)

  // someone with nothing left to swipe is never waited for, or a short deck (strict diets) would block the ranking for good
  const places = groupPlaces(restaurants, members)
  const left = (m: Member) => leftToSwipe(m, places)
  // fewer than 8 swipes: greyed at the table and left out until the app knows them, unless someone counts them anyway.
  // When nobody has enough yet, everyone counts and the list stays a shortlist (see tooEarly).
  const [forcedIn, setForcedIn] = useState<string[]>([])
  const [waitingOpen, setWaitingOpen] = useState<string | null>(null)
  const { nudge, nudged, status: nudgeStatus } = useNudge(base.features)
  const lowIds = members.filter((m) => confidence(m.swipes.length).level === 'low' && left(m) > 0 && !forcedIn.includes(m.id)).map((m) => m.id)
  const waitingIds = members.every((m) => lowIds.includes(m.id) || excluded.includes(m.id)) ? [] : lowIds
  const included = scope === 'mine' ? [actor] : members.filter((m) => !excluded.includes(m.id) && !waitingIds.includes(m.id))
  const party = scope === 'mine' ? members.length : included.length

  const input: RankInput = useMemo(() => {
    const boost: Weights = {}
    if (scope === 'mine')
      for (const b of BOOSTS) if (boosts.includes(b.id)) for (const f in b.weights) boost[f] = (boost[f] ?? 0) + b.weights[f]
    return {
      restaurants: nearby, members: included, weights, features,
      // @hcai HCAI-02 The ranking is automatic, and people steer it three ways: filter members, re-rank for yourself, or pin a place
      pinnedId: scope === 'group' ? state.pin?.restaurantId : null,
      boost: scope === 'mine' ? boost : undefined,
      rule: scope === 'group' ? state.rule : 'average',
    }
  }, [nearby, included.map((m) => m.id).join(), weights, features, state.pin, state.rule, scope, boosts]) // eslint-disable-line react-hooks/exhaustive-deps

  const { ranked, blocked } = useMemo(() => rankGroup(input), [input])
  const pinnedBy = state.pin ? members.find((m) => m.id === state.pin!.by) : undefined
  const openIndex = ranked.findIndex((r) => r.restaurant.id === openId)
  const openPlace = restaurants.find((r) => r.id === openId)
  const countLabel = (n: number) => (state.here ? `${n} ${n === 1 ? 'place' : 'places'} in your circle` : `All ${n} places`)
  const browseOpen = useMemo(() => browsePlaces(nearby, members, 'near', group.hotel).open, [nearby, members, group.hotel])

  // @hcai AMR-10 Until everyone at the table has 8 swipes, or has seen every place they can eat at, there is no front-runner, only an unordered shortlist of three
  const waiting = scope === 'group' ? included.filter((m) => confidence(m.swipes.length).level === 'low' && left(m) > 0) : []
  const tooEarly = waiting.length > 0 && !ranked[0]?.pinned
  const shortlist = tooEarly ? [...ranked.slice(0, 3)].sort((a, b) => a.restaurant.displayName.localeCompare(b.restaurant.displayName)) : []

  // the group's number one gets the front-runner marker, also when "Book early first" moves it down the screen
  const frontId = scope === 'group' && !tooEarly && ranked[0] && !ranked[0].pinned ? ranked[0].restaurant.id : null
  // the bar compares a place with the best and the worst place in the list, so small score gaps stay visible
  const listScores = ranked.filter((r) => !r.pinned).map((r) => r.groupScore)
  const best = Math.max(...listScores)
  const worst = Math.min(...listScores)
  const barPercent = (score: number) => (best === worst ? 100 : Math.round(15 + (85 * (score - worst)) / (best - worst)))

  const whyLine = (item: Ranked): string => {
    const { named, summary } = sharedReasons(included, weights, features[item.restaurant.id], actor.id)
    const fans = named
      .map((n) => ({ m: n.member, s: item.memberScores[n.member.id], r: n.reasons[0] }))
      .filter((f) => f.r)
      .sort((a, b) => b.s - a.s)
    const name = (id: string) => (id === 'me' ? 'You' : (members.find((m) => m.id === id)?.name ?? ''))
    const top = fans.find((f) => f.r.positive)
    const low = [...fans].reverse().find((f) => !f.r.positive && f.m.id !== top?.m.id)
    const parts = [top && `${name(top.m.id)} ${top.r.text}`, low && `${name(low.m.id)} ${low.r.text}`].filter(Boolean)
    return (parts.length ? parts : summary.slice(0, 1)).join(' · ')
  }
  // the viewer's own must-have, never another member's: ownFitReasons is only ever called with the viewer
  const mineFor = (item: Ranked): string | undefined => {
    const hit = ownFitReasons(item.restaurant, actor).find((x) => x.feature === 'must-have')
    return hit ? cap(hit.text) : undefined
  }
  const blockedWhy = (c: { memberId: string; kind: 'diet' | 'allergy'; what: string }) => {
    const whom = c.memberId === actor.id ? 'you' : 'someone in the group'
    return c.kind === 'diet' ? `no ${c.what} option, needed by ${whom}` : `${c.what} hard to avoid, a problem for ${whom}`
  }

  const toggleMember = (id: string) => {
    if (waitingIds.includes(id)) return setWaitingOpen(id)
    const next = excluded.includes(id) ? excluded.filter((x) => x !== id) : [...excluded, id]
    // at least one member stays in
    if (members.filter((m) => !next.includes(m.id) && !waitingIds.includes(m.id)).length > 0) setExcluded(next)
  }
  const waitingNames = members.filter((m) => waitingIds.includes(m.id)).map((m) => (m.id === 'me' ? 'you' : m.name))
  const waitingMember = members.find((m) => m.id === waitingOpen)
  const nameOf = (m: Member) => (m.id === 'me' ? 'You' : m.name)
  const out = members.filter((m) => excluded.includes(m.id))

  // every row keeps its place in the group ranking as its number, whichever way the list is sorted
  const row = (item: Ranked) => (
    <RankRow key={item.restaurant.id} rank={ranked.indexOf(item) + 1} item={item} whyLine={whyLine(item)}
      liked={swipeOn(actor, item.restaurant.id) === true} mine={mineFor(item)} barPercent={barPercent(item.groupScore)}
      front={item.restaurant.id === frontId} pinnedBy={pinnedBy} onOpen={() => setOpenId(item.restaurant.id)} />
  )
  const pinnedRows = ranked.filter((r) => r.pinned)

  return (
    <>
      <div className="screen" style={view === 'map' ? { display: 'flex', flexDirection: 'column' } : undefined}>
        <div className="stack" style={{ gap: 12 }}>
          <h1 className="title">Restaurants</h1>

          <HereChip here={state.here} stay={stay} onOpen={() => setPicking(true)} onReset={() => set({ here: null })} />
          {state.here && nearby.length === 0 && (
            <p className="small" role="status" style={{ color: 'var(--crimson-text)' }}>No places within {state.here.walkMin} min of your pin. Make the circle bigger or move the pin.</p>
          )}

          <div className="rank-for">
            <span className="label">Rank for</span>
            <Segmented label="Rank for" value={scope} onChange={setScope}
              options={[{ value: 'group', label: 'Group' }, { value: 'mine', label: actor.id === 'me' ? 'Me' : actor.name }, { value: 'browse', label: 'Browse all' }]} />
          </div>

          {scope === 'group' && (
            <section className="rk-who" aria-label="Who counts in this ranking">
              {/* @hcai FAIR-16 Anyone can switch members off and see whose taste shapes the list */}
              {/* @hcai DM-01 The people filter is the table itself: every seat shows a check or a cross, a tap leaves that person out and the list re-ranks at once, a second tap brings them back */}
              <div className="rk-table-wrap">
                {/* a key in the corner, like a map legend: the badge is a swipe count, white means few, purple means enough */}
                <div className="swipe-key" aria-hidden="true">
                  <span className="swipe-key-row"><span className="swipe-key-badge"><CardsIcon size={13} strokeWidth={2.4} /></span>swipes</span>
                  <span className="swipe-key-scale" />
                  <span className="swipe-key-ends"><span>0</span><span>20+</span></span>
                </div>
                <GroupTable members={members} size={Math.min(240, 190 + members.length * 10)} seat={46} onSeat={toggleMember} off={excluded} label="Who counts in this ranking"
                  counts={Object.fromEntries(members.map((m) => [m.id, m.swipes.length]))} waiting={waitingIds}
                  seatLabel={(m) => `${nameOf(m)}, ${m.swipes.length} swipes, ${confidence(m.swipes.length).label}, ${waitingIds.includes(m.id) ? 'not enough swipes yet, tap for options' : excluded.includes(m.id) ? 'left out, tap to bring back' : 'counts, tap to leave out'}`} />
              </div>
              <p className="sr-only" role="status">{out.length === 0 ? 'Everyone counts' : `Without ${out.map(nameOf).join(' and ')}`}</p>
              {waitingNames.length > 0 && (
                <p className="tiny muted" style={{ textAlign: 'center' }}>
                  {waitingNames.length === 1 && waitingNames[0] === 'you'
                    ? 'Ranked without you until you have 8 swipes. Tap your grey seat for options.'
                    : `Ranked without ${listNames(waitingNames)} until ${waitingNames.length === 1 ? 'they have' : 'each has'} 8 swipes. Tap a grey seat to nudge.`}
                </p>
              )}
              {nudgeStatus && <p className="tiny muted" role="status" style={{ textAlign: 'center' }}>{nudgeStatus}</p>}
              <button className="rk-rule" aria-expanded={showRule} aria-controls="rule-panel" onClick={() => setShowRule(!showRule)}>
                {RULE_LABEL[state.rule]}<ChevronIcon size={14} style={{ transform: showRule ? 'rotate(-90deg)' : 'rotate(90deg)' }} />
              </button>
              {showRule && (
                <div className="stack" id="rule-panel" style={{ gap: 6 }}>
                  <p className="label">How the group is counted</p>
                  <Segmented label="How the group is counted" value={state.rule} onChange={(rule) => set({ rule })}
                    options={[{ value: 'average', label: RULE_LABEL.average }, { value: 'least-misery', label: RULE_LABEL['least-misery'] }]} />
                  <p className="tiny muted">
                    {state.rule === 'average'
                      ? 'The highest average wins, even if one of you is lukewarm about it.'
                      : 'A place only counts as much as it suits the least happy person.'}
                  </p>
                </div>
              )}
            </section>
          )}

          {scope === 'mine' && (
            <div className="stack" style={{ gap: 6 }}>
              <div className="chips scroll" role="group" aria-label="Re-rank by">
                {BOOSTS.map((b) => (
                  <button key={b.id} className="chip" aria-pressed={boosts.includes(b.id)}
                    onClick={() => setBoosts(boosts.includes(b.id) ? boosts.filter((x) => x !== b.id) : [...boosts, b.id])}>
                    {b.label}
                  </button>
                ))}
              </div>
              <p className="tiny muted">Only you see this order. It does not change the group ranking or what the app learned.</p>
            </div>
          )}
        </div>

        {/* how many places, and list or map, right above the places themselves */}
        <div className="results-head">
          {scope === 'browse'
            ? <h2 className="h2">{countLabel(browseOpen.length)}</h2>
            : <InfoHeading title={countLabel(ranked.length)} info="The bar compares each place with the best and the worst in this list. Tap a place to see its bill." />}
          <div className="view-toggle" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
            <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>Map</button>
          </div>
        </div>

        {scope === 'browse' ? (
          view === 'list' ? (
            <div style={{ marginTop: 8 }}>
              <BrowseList restaurants={nearby} members={members} viewer={actor} from={group.hotel} sort={sort} onSort={setSort} onOpen={setOpenId} />
            </div>
          ) : (
            <div style={{ flex: '1 0 auto', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <MapView numbered={false} ranked={browseOpen.map((restaurant) => ({ restaurant, lead: leadOf(restaurant) }))} hotel={stay} here={state.here} onDropPin={dropPin} onOpen={setOpenId} />
              <p className="tiny muted">Places your whole group can eat at. H is where you stay. Press and hold the map to drop your own pin.</p>
            </div>
          )
        ) : view === 'list' ? (
          <div className="stack" style={{ marginTop: 8, gap: 10 }}>
            {tooEarly && (
              <>
                <TooEarly waiting={waiting} left={left} />
                <h2 className="h2" style={{ marginTop: 12 }}>Shortlist so far</h2>
                <p className="tiny muted" style={{ marginTop: -6 }}>Three places that look promising, in no particular order.</p>
                <ol className="stack" style={listStyle}>
                  {shortlist.map((item) => (
                    <RankRow key={item.restaurant.id} rank={0} unranked item={item} whyLine={whyLine(item)} liked={swipeOn(actor, item.restaurant.id) === true}
                      mine={mineFor(item)} onOpen={() => setOpenId(item.restaurant.id)} />
                  ))}
                </ol>
                {!showRough && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setShowRough(true)}>Show the rough ranking anyway</button>}
                {showRough && <h2 className="h2" style={{ marginTop: 12 }}>Rough ranking</h2>}
              </>
            )}
            {(!tooEarly || showRough) && ranked.length > 0 && (
              <>
                {/* @hcai ERR-04 "Book early first" is a predictable second sort the group switches on: it only groups the list by how early to reserve, keeps the group order inside each group and the front-runner marker on the overall number one */}
                <div className="rk-sort">
                  <div className="grow">
                    <p className="strong">Book early first</p>
                    <p className="tiny muted">Places you have to reserve earliest come first. The group order stays inside each.</p>
                  </div>
                  <Switch checked={state.bookEarly} onChange={(bookEarly) => set({ bookEarly })} label="Book early first" />
                </div>
                {!state.bookEarly ? (
                  <ol className="stack" style={listStyle}>{ranked.map(row)}</ol>
                ) : (
                  <>
                    {pinnedRows.length > 0 && <ol className="stack" style={listStyle}>{pinnedRows.map(row)}</ol>}
                    {byLead(ranked.filter((r) => !r.pinned)).map((g) => (
                      <section key={g.lead} className="stack" style={{ gap: 10 }} aria-labelledby={`lead-${g.lead}`}>
                        <h3 className="lead-head" id={`lead-${g.lead}`}>{LEAD_LABEL[g.lead]}<span className="n">· {g.items.length}</span></h3>
                        <ol className="stack" style={listStyle}>{g.items.map(row)}</ol>
                      </section>
                    ))}
                  </>
                )}
              </>
            )}
            {blocked.length > 0 && (
              <div className="card stack" style={{ gap: 8 }}>
                <button className="row between" style={{ background: 'none', border: 0, padding: 0, minHeight: 44, width: '100%', textAlign: 'left' }}
                  aria-expanded={showBlocked} onClick={() => setShowBlocked(!showBlocked)}>
                  <span className="strong">{blocked.length} places hidden for diets or allergies</span>
                  <ChevronIcon size={20} style={{ transform: showBlocked ? 'rotate(90deg)' : undefined }} />
                </button>
                {showBlocked && (
                  <ul className="stack small" style={{ margin: 0, paddingLeft: 18, gap: 4 }}>
                    {blocked.map((b) => (
                      <li key={b.restaurant.id}>
                        <span className="strong">{b.restaurant.displayName}</span>:{' '}
                        {[...new Set(b.conflicts.map(blockedWhy))].join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ) : (
          <div style={{ flex: '1 0 auto', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <MapView ranked={ranked} hotel={stay} here={state.here} onDropPin={dropPin} onOpen={setOpenId} />
            <p className="tiny muted">Top {Math.min(15, ranked.length)} of {ranked.length}. H is where you stay. Tap a number for details, press and hold the map to drop your own pin.</p>
          </div>
        )}
      </div>
      <AnimatePresence>
        {waitingMember && (
          <WaitingSheet member={waitingMember} isYou={waitingMember.id === actor.id} nudged={nudged.includes(waitingMember.id)}
            onNudge={() => nudge(waitingMember)} onSwipeMore={goToSwipe}
            onCountAnyway={() => setForcedIn([...forcedIn, waitingMember.id])} onClose={() => setWaitingOpen(null)} />
        )}
        {picking && (
          <HereSheet here={state.here} stay={stay} restaurants={restaurants} places={places} onChange={(here) => set({ here })}
            onReset={() => set({ here: null })} onClose={() => setPicking(false)} />
        )}
        {scope === 'browse' && openPlace && (
          <PlaceSheet restaurant={openPlace} distanceKm={distanceKm(group.hotel, openPlace.location)} hotelLabel={group.hotel.label}
            note={swipeOn(actor, openPlace.id) === true ? 'You liked this' : undefined} onClose={() => setOpenId(null)} />
        )}
        {scope !== 'browse' && openIndex >= 0 && (
          <WhySheet item={ranked[openIndex]} rank={openIndex + 1} input={input} group={group} party={party}
            canPin={scope === 'group'} onClose={() => setOpenId(null)} />
        )}
      </AnimatePresence>
    </>
  )
}
