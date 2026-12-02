import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Charles } from '../components/Charles'
import type { LatLng, Member } from '../types'
import { useGroup, useStore } from '../store'
import { confidence } from '../model/learn'
import { ownFitReasons, sharedReasons } from '../model/explain'
import { byLead, dayLabel, LEAD_LABEL } from '../model/booking'
import { groupPlaces, leftToSwipe, rankGroup, swipeOn, type GroupRule, type RankInput, type Ranked } from '../model/rank'
import { Avatar, InfoHeading, Segmented, Switch, listNames } from '../components/Bits'
import { RankRow } from '../components/RankRow'
import { TooEarly } from '../components/FrontRunner'
import { useNudge, WaitingSheet } from '../components/Waiting'
import { GroupTable } from '../components/GroupTable'
import { WhySheet } from '../components/WhySheet'
import { MapView } from '../components/MapView'
import { BrowseList, browsePlaces, type BrowseSort } from '../components/BrowseList'
import { PlaceSheet } from '../components/PlaceSheet'
import { BookingSheet } from '../components/BookingSheet'
import { distanceKm, featuresOf } from '../model/features'
import { HereEditor, RadiusPicker, defaultHere, pinLabel } from '../components/HerePicker'
import { nearHere } from '../model/here'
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
  const bookedLabel = (id: string) => { const b = state.bookings[id]; return b ? `Booked · ${dayLabel(b.day)}, ${b.time}` : undefined }
  // what to go back to on Cancel
  const [beforeEdit, setBeforeEdit] = useState<State['here']>(null)
  const dropPin = (p: LatLng) => set({ here: { ...p, label: pinLabel(p, restaurants), walkMin: here.walkMin } })
  // with a pin, only the places inside its circle are listed, ranked or shown on the map
  const nearby = useMemo(() => nearHere(restaurants, here), [restaurants, here])
  // @hcai HCAI-02 One control says whose taste orders the list: the group's, only mine, or nobody's (Browse, every place unranked)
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
    }
  }, [nearby, included.map((m) => m.id).join(), weights, features, state.pin, state.rule, scope]) // eslint-disable-line react-hooks/exhaustive-deps

  const { ranked, blocked } = useMemo(() => rankGroup(input), [input])
  const pinnedBy = state.pin ? members.find((m) => m.id === state.pin!.by) : undefined
  const openIndex = ranked.findIndex((r) => r.restaurant.id === openId)
  const openPlace = restaurants.find((r) => r.id === openId)
  const countLabel = (n: number) => (here.walkMin !== null ? `${n} ${n === 1 ? 'place' : 'places'} in your circle` : `All ${n} places`)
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
      front={item.restaurant.id === frontId} pinnedBy={pinnedBy} booked={bookedLabel(item.restaurant.id)} onOpen={() => setOpenId(item.restaurant.id)} />
  )
  const pinnedRows = ranked.filter((r) => r.pinned)

  return (
    <>
      <div className="screen">
        <div className="stack" style={{ gap: 12 }}>
          <div className="row between">
            <h1 className="title">Restaurants</h1>
            {/* once the explanation is closed, Charles waits here; a tap brings it back */}
            {state.seenRestaurantsTip && (
              <motion.button type="button" className="charles-corner" layoutId="charles-r" aria-label="Charles: what am I looking at?"
                onClick={() => set({ seenRestaurantsTip: false })} transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}>
                <Charles size={40} />
              </motion.button>
            )}
          </div>

          {/* @hcai AMR-01 On first sight of the list Charles says what it is: his suggestions for the whole group, and how to look elsewhere */}
          {!state.seenRestaurantsTip && (
            <section className="charles-card" aria-label="Charles explains this page">
              <motion.span layoutId="charles-r" className="charles-card-face" transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}><Charles size={64} /></motion.span>
              <div className="stack" style={{ gap: 6, flex: 1 }}>
                <p className="intro-bubble tail-left">These are my suggestions, fitted to your <b>whole</b> group.</p>
                <p className="intro-bubble">Want another area? Tap <b>Change location</b> on the map and move it. I'll suggest again for your group's taste.</p>
                <button type="button" className="btn slim primary" style={{ alignSelf: 'flex-start' }} onClick={() => set({ seenRestaurantsTip: true })}>Got it</button>
              </div>
            </section>
          )}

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
                    <button type="button" className="table-row" onClick={() => setBookingId(r.id)}>
                      <img className="thumb sm" src={r.photos[0].src} alt="" />
                      <span className="grow stack" style={{ gap: 2 }}>
                        <span className="strong">{r.displayName}</span>
                        <span className="small muted">{dayLabel(b.day)}, {b.time} · {b.size} people</span>
                      </span>
                      <ChevronIcon size={18} style={{ flex: 'none', color: 'var(--ink-2)' }} />
                    </button>
                  </li>
                ))}
              </ul>}
            </section>
          )}

          <div className="rank-for">
            <span className="label">Rank for</span>
            <Segmented label="Rank for" value={scope} onChange={setScope}
              options={[{ value: 'group', label: 'Group' }, { value: 'mine', label: actor.id === 'me' ? 'Me' : actor.name }, { value: 'browse', label: 'Browse all' }]} />
          </div>

          {scope === 'group' && (
            <section className="rk-who" aria-label="Who counts in this ranking">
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
                </div>
              )}
            </section>
          )}

        </div>

        {/* how many places, and list or map, right above the places themselves */}
        <div className="results-head">
          {scope === 'browse'
            ? <h2 className="h2">{countLabel(browseOpen.length)}</h2>
            : <InfoHeading title={countLabel(ranked.length)} info="The bar compares each place with the best and the worst in this list. Tap a place to see its bill." />}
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
                <div className="map-top">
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
            onBook={() => setBookingId(openPlace.id)} bookLabel={state.bookings[openPlace.id] ? 'Your booking' : 'Book a table'} />
        )}
        {scope !== 'browse' && openIndex >= 0 && (
          <WhySheet item={ranked[openIndex]} rank={openIndex + 1} input={input} group={group} party={party}
            canPin={scope === 'group'} onClose={() => setOpenId(null)} onBook={() => setBookingId(ranked[openIndex].restaurant.id)} />
        )}
        {bookingPlace && (
          <BookingSheet key="booking" restaurant={bookingPlace} members={members} onClose={() => setBookingId(null)} />
        )}
      </AnimatePresence>
    </>
  )
}
