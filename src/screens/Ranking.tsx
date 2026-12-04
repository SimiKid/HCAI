import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Charles } from '../components/Charles'
import type { LatLng, Member } from '../types'
import { useGroup, useStore } from '../store'
import { confidence } from '../model/learn'
import { conflictLine, mustLabel, mustVerb, ownFitReasons, sharedReasons } from '../model/explain'
import { byLead, dayLabel, LEAD_LABEL } from '../model/booking'
import { groupPlaces, leftToSwipe, rankGroup, swipeOn, whyEmpty, type GroupRule, type RankInput, type Ranked } from '../model/rank'
import { Avatar, Segmented, Switch, listNames } from '../components/Bits'
import { RankRow } from '../components/RankRow'
import { TooEarly } from '../components/FrontRunner'
import { useNudge, WaitingSheet } from '../components/Waiting'
import { GroupTable } from '../components/GroupTable'
import { WhySheet } from '../components/WhySheet'
import { MapView } from '../components/MapView'
import { BrowseList, browsePlaces, type BrowseSort } from '../components/BrowseList'
import { PlaceSheet } from '../components/PlaceSheet'
import { BookingSheet } from '../components/BookingSheet'
import { VisitSheet } from '../components/VisitSheet'
import { isOver, toAsk, visitLine } from '../model/visit'
import { distanceKm, featuresOf } from '../model/features'
import { HereEditor, RadiusPicker, defaultHere, pinLabel } from '../components/HerePicker'
import { MAX_WALK, nearHere } from '../model/here'
import type { State } from '../state'
import { leadOf } from '../model/booking'
import { CardsIcon, ChevronIcon, PinIcon } from '../components/Icons'
import '../styles/ranking.css'

const RULE_LABEL: Record<GroupRule, string> = { average: 'Best on average', 'least-misery': 'Nobody left unhappy' }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const listStyle = { listStyle: 'none', margin: 0, padding: 0, gap: 10 } as const

export function RankingScreen({ goToSwipe }: { goToSwipe: () => void }) {
  const { state, set, restaurants } = useStore()
  const base = useGroup()
  const stay = base.hotel
  // with a pin, "near" and walking times are measured from the pin; the weights learned from swipes stay as they are
  // nobody changed anything: the stay with a 15 minute circle
  const here = useMemo(() => state.here ?? defaultHere(stay), [state.here, stay])
  const group = useMemo(() => here.atStay
    ? base
    : { ...base, hotel: here, features: Object.fromEntries(restaurants.map((r) => [r.id, featuresOf(r, here)])) }, [base, here, restaurants])
  const { members, weights, features, actor } = group
  const [editingHere, setEditingHere] = useState(false)
  const [tableOpen, setTableOpen] = useState(false)
  const [bookingId, setBookingId] = useState<string | null>(null)
  const [tablesOpen, setTablesOpen] = useState(false)
  // Charles looks in at the map for a moment after the area or radius changed
  const [mapPeek, setMapPeek] = useState(0)
  const peekTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const peekMap = () => {
    // the hint in his bubble has done its job once the area or radius changed
    if (!state.seenRestaurantsTip) set({ seenRestaurantsTip: true })
    setMapPeek((n) => n + 1)
    clearTimeout(peekTimer.current)
    peekTimer.current = setTimeout(() => setMapPeek(0), 2400)
  }
  const bookingPlace = restaurants.find((r) => r.id === bookingId)
  // every booking on this trip, soonest first
  const myTables = Object.values(state.bookings)
    .map((b) => ({ b, r: restaurants.find((x) => x.id === b.restaurantId) }))
    .filter((t): t is { b: (typeof t)['b']; r: NonNullable<(typeof t)['r']> } => !!t.r)
    .sort((x, y) => (x.b.day + x.b.time).localeCompare(y.b.day + y.b.time))
  // after a visit the row says so, in the member's own words; nobody else's phone ever shows it
  const bookedLabel = (id: string) => {
    const b = state.bookings[id]
    const told = visitLine(state.visits[id])
    return told ? `Been there · ${told}` : b ? `Booked · ${dayLabel(b.day)}, ${b.time}` : undefined
  }
  // Charles asks how it was: the sheet, and the one table he gently brings up by himself
  const [visitId, setVisitId] = useState<string | null>(null)
  const visitPlace = restaurants.find((r) => r.id === visitId)
  const now = useMemo(() => Date.now(), [state.bookings, state.visits]) // eslint-disable-line react-hooks/exhaustive-deps
  const askAbout = toAsk(state.bookings, state.visits, now)[0]
  const askPlace = askAbout && restaurants.find((r) => r.id === askAbout.restaurantId)
  // a table whose dinner is over, or one already talked about, opens the "how was it" conversation instead of the booking
  const openTable = (id: string) => {
    const b = state.bookings[id]
    const v = state.visits[id]
    if ((v && v.status !== 'skipped') || (b && isOver(b, now))) setVisitId(id)
    else setBookingId(id)
  }
  // what to go back to on Cancel
  const [beforeEdit, setBeforeEdit] = useState<State['here']>(null)
  const dropPin = (p: LatLng) => set({ here: { ...p, label: pinLabel(p, restaurants), walkMin: here.walkMin } })
  // with a pin, only the places inside its circle are listed, ranked or shown on the map
  const nearby = useMemo(() => nearHere(restaurants, here), [restaurants, here])
  // @hcai HCAI-02 One control says whose taste orders the list: the group's, only mine, or nobody's (All places, every place in the circle, unranked)
  const [scope, setScope] = useState<'group' | 'mine' | 'browse'>('group')
  const [sort, setSort] = useState<BrowseSort>('near')
  const [excluded, setExcluded] = useState<string[]>([])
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
    return {
      restaurants: nearby, members: included, weights, features,
      // @hcai HCAI-02 The ranking is automatic, and people steer it three ways: filter members, rank by their own taste alone (Me), or pin a place
      pinnedId: scope === 'group' ? state.pin?.restaurantId : null,
      rule: scope === 'group' ? state.rule : 'average',
      // whoever is still swiping is waited for with their taste, not with their Musts: those count from the start
      vetoBy: scope === 'mine' ? [actor] : members.filter((m) => !excluded.includes(m.id)),
    }
  }, [nearby, included.map((m) => m.id).join(), excluded.join(), members, weights, features, state.pin, state.rule, scope]) // eslint-disable-line react-hooks/exhaustive-deps

  const { ranked, blocked } = useMemo(() => rankGroup(input), [input])
  const pinnedBy = state.pin ? members.find((m) => m.id === state.pin!.by) : undefined
  const openIndex = ranked.findIndex((r) => r.restaurant.id === openId)
  const openPlace = restaurants.find((r) => r.id === openId)
  // the part of Charles's sentence about where: "within 15 min of Barri Gòtic", "around your pin in Gràcia"
  const place = here.atStay ? stay.label : here.label.replace(/^Pin in /, 'your pin in ')
  const where = here.walkMin !== null ? <>within <b>{here.walkMin} min</b> of <b>{place}</b></> : <>around <b>{place}</b></>
  const sentenceKey = [scope, included.length, ranked.length, nearby.length, here.walkMin, place].join('|')
  const browse = useMemo(() => browsePlaces(nearby, members, 'near', group.hotel), [nearby, members, group.hotel])
  // Charles only talks about clashing musts when they leave nothing at all
  const emptied = scope !== 'browse' && nearby.length > 0 && ranked.length === 0 && blocked.length > 0
  const why = useMemo(() => (emptied ? whyEmpty(nearby, input.vetoBy ?? input.members) : null), [emptied, nearby, input])
  const mustsSay = (() => {
    if (!why) return null
    const clash = why.clashes.find(([a, b]) => a.memberId === actor.id || b.memberId === actor.id) ?? why.clashes[0]
    if (clash) {
      const [a, b] = clash[1].memberId === actor.id ? [clash[1], clash[0]] : clash
      return a.memberId === actor.id
        ? <>You {mustVerb(a, true)}, and someone else {mustVerb(b, false)}. No place {where} has both.</>
        : <>One of you {mustVerb(a, false)}, and another {mustVerb(b, false)}. No place {where} has both.</>
    }
    const one = why.alone.find((c) => c.memberId === actor.id) ?? why.alone[0]
    if (one) return one.memberId === actor.id
      ? <>Your must, <b>{mustLabel(one)}</b>, rules out every place {where}.</>
      : <>One must in the group, <b>{mustLabel(one)}</b>, rules out every place {where}.</>
    return <>Together, your group's musts rule out every place {where}.</>
  })()
  const blockedRef = useRef<HTMLDivElement>(null)
  const showRemoved = () => { setShowBlocked(true); setTimeout(() => blockedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }
  const walkFurther = () => { if (here.walkMin !== null) { set({ here: { ...here, walkMin: here.walkMin >= MAX_WALK ? null : here.walkMin + 5 } }); peekMap() } }
  const browseOpen = browse.open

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
  // the viewer's own matched wish, never another member's: ownFitReasons is only ever called with the viewer
  const mineFor = (item: Ranked): string | undefined => {
    const hit = ownFitReasons(item.restaurant, actor).find((x) => x.feature === 'must-have')
    return hit ? cap(hit.text) : undefined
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
      front={item.restaurant.id === frontId} pinnedBy={pinnedBy} booked={bookedLabel(item.restaurant.id)} onOpen={() => setOpenId(item.restaurant.id)} />
  )
  const pinnedRows = ranked.filter((r) => r.pinned)

  return (
    <>
      <div className="screen">
        <div className="stack" style={{ gap: 12 }}>
          <h1 className="title">Restaurants</h1>

          {/* the tables already booked, where they were booked; a tap opens the booking to share or cancel */}
          {myTables.length > 0 && (
            <section className="tables-card" aria-label="Your reservations">
              <button type="button" className="tables-head" aria-expanded={tablesOpen} aria-controls="tables-list" onClick={() => setTablesOpen(!tablesOpen)}>
                <span className="grow">Your reservations</span>
                <span className="tables-n">{myTables.length}</span>
                <ChevronIcon size={14} style={{ transform: tablesOpen ? 'rotate(-90deg)' : 'rotate(90deg)' }} />
              </button>
              {tablesOpen && <ul className="tables-list" id="tables-list">
                {myTables.map(({ b, r }) => (
                  <li key={b.restaurantId}>
                    <button type="button" className="table-row" onClick={() => openTable(r.id)}>
                      <img className="thumb sm" src={r.photos[0].src} alt="" />
                      <span className="grow stack" style={{ gap: 2 }}>
                        <span className="strong">{r.displayName}</span>
                        <span className="small muted">{dayLabel(b.day)}, {b.time} · {b.size} people</span>
                        {visitLine(state.visits[r.id])
                          ? <span className="small strong">{visitLine(state.visits[r.id])}</span>
                          : isOver(b, now) && state.visits[r.id]?.status !== 'not-gone' && <span className="small strong">How was it?</span>}
                      </span>
                      <ChevronIcon size={18} style={{ flex: 'none', color: 'var(--ink-2)' }} />
                    </button>
                  </li>
                ))}
              </ul>}
            </section>
          )}

          {/* a gentle prompt, once per table: Charles brings up a dinner that is over. "Not now" is an answer too, he does not ask again */}
          {askAbout && askPlace && !visitId && (
            <section className="charles-says" aria-label="Charles asks about your visit">
              <span className="charles-says-face"><Charles size={48} /></span>
              <div className="charles-says-bubble">
                <p>How was <b>{askPlace.displayName}</b> on {dayLabel(askAbout.day)}? Tell me in a few taps and I learn from it.</p>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn slim" style={{ background: 'rgba(255, 255, 255, 0.6)', color: '#14261d' }}
                    onClick={() => set((s) => ({ visits: { ...s.visits, [askAbout.restaurantId]: { restaurantId: askAbout.restaurantId, by: actor.id, status: 'skipped' } } }))}>Not now</button>
                  <button className="btn slim primary" onClick={() => setVisitId(askAbout.restaurantId)}>Tell Charles</button>
                </div>
              </div>
            </section>
          )}

          {/* @hcai AMR-01 The page is Charles's answer: one sentence says what the list is right now (for whom, how many, how far, from where), and the "for whom" control sits in his bubble */}
          <section className="charles-says" aria-label="Charles explains this list" data-tour="say">
            <span className="charles-says-face"><Charles size={48} /></span>
            <div className="charles-says-bubble">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={editingHere ? 'pin' : sentenceKey} role="status" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  {editingHere ? (
                    // in pin mode he says what the pin does and what it leaves alone
                    <>Out in town? <b>Move the map under the pin</b> and I'll show {scope === 'group' ? 'the places that fit your group' : scope === 'mine' ? 'the places that fit you' : 'every place'} around there. The group's stay doesn't change.</>
                  ) : nearby.length === 0 ? (
                    <>I found nothing within <b>{here.walkMin} min</b>. Try a bigger radius or move the pin.</>
                  ) : mustsSay ? (
                    mustsSay
                  ) : scope === 'browse' ? (
                    <>Here are <b>all {nearby.length} {nearby.length === 1 ? 'place' : 'places'}</b> {where}, with no ranking. I stay out of this one.{browse.closed.length > 0 && <> {browse.closed.length} of them don't work for everyone and wait at the end.</>}</>
                  ) : (
                    <>I found <b>{ranked.length} {ranked.length === 1 ? 'place' : 'places'}</b> {scope === 'group' ? (included.length === members.length ? <>for your <b>whole group</b></> : <>for <b>{included.length} of your {members.length}</b></>) : <>just for <b>{actor.id === 'me' ? 'you' : actor.name}</b></>}, {where}.</>
                  )}
                </motion.p>
              </AnimatePresence>
              {mustsSay && !editingHere && (
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn slim" style={{ background: 'rgba(255, 255, 255, 0.6)', color: '#14261d' }} onClick={showRemoved}>
                    Show the {blocked.length} {blocked.length === 1 ? 'place' : 'places'} they removed
                  </button>
                  {here.walkMin !== null && <button className="btn slim primary" onClick={walkFurther}>Walk further</button>}
                </div>
              )}
              {!state.seenRestaurantsTip && !editingHere && <p className="charles-says-hint">Out in town? Move the pin to where you are and I'll look again. Only on your phone.</p>}
              <Segmented label="Suggest for" value={scope} onChange={setScope}
                options={[{ value: 'group', label: 'Group' }, { value: 'mine', label: actor.id === 'me' ? 'Me' : actor.name }, { value: 'browse', label: 'All places' }]} />
            </div>
          </section>

          {scope === 'group' && (
            <section className="rk-who" aria-label="Who counts in this ranking" data-tour="who">
              {/* closed by default: one row with the faces and who counts; a tap opens the table */}
              <button type="button" className="rk-who-head" aria-expanded={tableOpen} aria-controls="rk-table" onClick={() => setTableOpen(!tableOpen)}>
                <span className="rk-faces" aria-hidden="true">
                  {members.map((m) => (
                    <span key={m.id} className={excluded.includes(m.id) || waitingIds.includes(m.id) ? 'rk-face off' : 'rk-face'}
                      style={{ '--fill': `${Math.round(Math.min(1, m.swipes.length / 20) * 100)}%` } as CSSProperties}>
                      <Avatar member={m} size={30} />
                    </span>
                  ))}
                </span>
                <span className="grow rk-who-sum">
                  <span className="strong">{included.length === members.length ? 'Everyone counts' : `${included.length} of ${members.length} count`}</span>
                  <span className="tiny muted">{RULE_LABEL[state.rule]}</span>
                </span>
                <ChevronIcon size={18} style={{ flex: 'none', transform: tableOpen ? 'rotate(-90deg)' : 'rotate(90deg)' }} />
              </button>
              {tableOpen && (
                <div className="rk-who-body" id="rk-table">
                  {/* @hcai FAIR-16 Anyone can switch members off and see whose taste shapes the list */}
                  {/* @hcai DM-01 The people filter is the table itself: every seat shows a check or a cross, a tap leaves that person out and the list re-ranks at once, a second tap brings them back */}
                  <div className="rk-table-wrap">
                    {/* a key in the corner, like a map legend: the number on a seat is that person's swipes */}
                    <div className="swipe-key" aria-hidden="true">
                      <span className="swipe-key-row"><span className="swipe-key-badge"><CardsIcon size={13} strokeWidth={2.4} /></span>Number of swipes</span>
                    </div>
                    <GroupTable members={members} size={Math.min(240, 190 + members.length * 10)} seat={46} onSeat={toggleMember} off={excluded} label="Who counts in this ranking"
                      counts={Object.fromEntries(members.map((m) => [m.id, m.swipes.length]))} waiting={waitingIds}
                      seatLabel={(m) => `${nameOf(m)}, ${m.swipes.length} swipes, ${confidence(m.swipes.length).label}, ${waitingIds.includes(m.id) ? 'not enough swipes yet, tap for options' : excluded.includes(m.id) ? 'left out, tap to bring back' : 'counts, tap to leave out'}`} />
                  </div>
                  <p className="sr-only" role="status">{out.length === 0 ? 'Everyone counts' : `Without ${out.map(nameOf).join(' and ')}`}</p>
                  {waitingNames.length > 0 && (
                    <p className="tiny muted" style={{ textAlign: 'center' }}>
                      {waitingNames.length === 1 && waitingNames[0] === 'you'
                        ? 'Ranked without your taste until you have 8 swipes; your musts already count. Tap your grey seat for options.'
                        : `Ranked without ${listNames(waitingNames)}'s taste until ${waitingNames.length === 1 ? 'they have' : 'each has'} 8 swipes; musts already count. Tap a grey seat to nudge.`}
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
                </div>
              )}
            </section>
          )}

        </div>


        {/* one map, always there: the places, the stay, your pin and its circle. Change location turns it into pin mode in place. */}
        <section className="results-map stack" aria-label="Map and location">
          {editingHere ? (
            <HereEditor here={here} stay={stay} restaurants={restaurants} onChange={(h) => set({ here: h })}
              onReset={() => set({ here: null })} onConfirm={() => { setEditingHere(false); peekMap() }}
              onCancel={() => { set({ here: beforeEdit }); setEditingHere(false) }} />
          ) : (
            <>
              <div className="map-wrap">
                {scope === 'browse'
                  ? <MapView numbered={false} ranked={browseOpen.map((restaurant) => ({ restaurant, lead: leadOf(restaurant) }))} hotel={stay} here={here} onDropPin={dropPin} onOpen={setOpenId} />
                  : <MapView ranked={ranked} hotel={stay} here={here} onDropPin={dropPin} onOpen={setOpenId} />}
                <div className="map-top" data-tour="where">
                  <button type="button" className="map-btn" onClick={() => { setBeforeEdit(state.here); setEditingHere(true) }}>
                    <PinIcon size={16} />Change location
                  </button>
                  <RadiusPicker walkMin={here.walkMin} onChange={(w) => { set({ here: { ...here, walkMin: w } }); peekMap() }} />
                </div>
                {/* after a new area or radius, Charles looks in to say the list followed */}
                <AnimatePresence>
                  {mapPeek > 0 && (
                    <motion.div key={mapPeek} className="charles-peek on-map" aria-hidden="true" initial={{ x: 90, rotate: 12 }} animate={{ x: 0, rotate: -6 }}
                      exit={{ x: 100, rotate: 12 }} transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }}>
                      <span className="charles-shout small">Here's what fits your group there!</span>
                      <Charles size={56} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              {nearby.length === 0 && (
                <p className="small" role="status" style={{ color: 'var(--crimson-text)' }}>No places within {here.walkMin} min. Pick a bigger radius or move the pin.</p>
              )}
            </>
          )}
        </section>

        {scope === 'browse' ? (
          <div style={{ marginTop: 16 }}>
            <BrowseList restaurants={nearby} members={members} viewer={actor} from={group.hotel} sort={sort} onSort={setSort} onOpen={setOpenId} booked={bookedLabel} />
          </div>
        ) : (
          <div className="stack" style={{ marginTop: 16, gap: 10 }}>
            {tooEarly && (
              <>
                <TooEarly waiting={waiting} left={left} />
                <h2 className="h2" style={{ marginTop: 12 }}>Shortlist so far</h2>
                <p className="tiny muted" style={{ marginTop: -6 }}>Three places that look promising, in no particular order.</p>
                <ol className="stack" style={listStyle} data-tour="list">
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
                  <ol className="stack" style={listStyle} data-tour="list">{ranked.map(row)}</ol>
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
              <div className="card stack" style={{ gap: 8 }} ref={blockedRef}>
                <button className="row between" style={{ background: 'none', border: 0, padding: 0, minHeight: 44, width: '100%', textAlign: 'left' }}
                  aria-expanded={showBlocked} onClick={() => setShowBlocked(!showBlocked)}>
                  <span className="strong">{blocked.length} {blocked.length === 1 ? 'place' : 'places'} hidden by musts</span>
                  <ChevronIcon size={20} style={{ transform: showBlocked ? 'rotate(90deg)' : undefined }} />
                </button>
                {showBlocked && (
                  <ul className="stack small" style={{ margin: 0, paddingLeft: 18, gap: 4 }}>
                    {blocked.map((b) => (
                      <li key={b.restaurant.id}>
                        <span className="strong">{b.restaurant.displayName}</span>:{' '}
                        {[...new Set(b.conflicts.map((c) => conflictLine(c, actor.id)))].join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <AnimatePresence>
        {waitingMember && (
          <WaitingSheet member={waitingMember} isYou={waitingMember.id === actor.id} nudged={nudged.includes(waitingMember.id)}
            onNudge={() => nudge(waitingMember)} onSwipeMore={goToSwipe}
            onCountAnyway={() => setForcedIn([...forcedIn, waitingMember.id])} onClose={() => setWaitingOpen(null)} />
        )}
        {scope === 'browse' && openPlace && (
          <PlaceSheet restaurant={openPlace} distanceKm={distanceKm(group.hotel, openPlace.location)} hotelLabel={group.hotel.label}
            note={swipeOn(actor, openPlace.id) === true ? 'You liked this' : undefined} onClose={() => setOpenId(null)}
            onBook={() => setBookingId(openPlace.id)} bookLabel={state.bookings[openPlace.id] ? 'Your booking' : 'Book a table'}
            onVisited={() => { setVisitId(openPlace.id); setOpenId(null) }} />
        )}
        {scope !== 'browse' && openIndex >= 0 && (
          <WhySheet item={ranked[openIndex]} rank={openIndex + 1} input={input} group={group} party={party}
            canPin={scope === 'group'} onClose={() => setOpenId(null)} onBook={() => setBookingId(ranked[openIndex].restaurant.id)}
            onVisited={() => { setVisitId(ranked[openIndex].restaurant.id); setOpenId(null) }} />
        )}
        {bookingPlace && (
          <BookingSheet key="booking" restaurant={bookingPlace} members={members} onClose={() => setBookingId(null)}
            onVisited={() => { setVisitId(bookingPlace.id); setBookingId(null) }} />
        )}
        {visitPlace && (
          <VisitSheet key="visit" restaurant={visitPlace} booking={state.bookings[visitPlace.id]} onClose={() => setVisitId(null)} />
        )}
      </AnimatePresence>
    </>
  )
}
