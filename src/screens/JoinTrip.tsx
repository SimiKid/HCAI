import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import type { Budget, LatLng, PersonalTrip, Stay, TripPref, Wish } from '../types'
import { resolveStay } from '../data/source'
import { findPlaces, knownPlaces, stayLabel } from '../data/places'
import { TRIP_CITY, localIdeas } from '../data/local'
import { matchText } from '../model/musthave'
import { patchPersonal, patchTrip, personalOf, useGroup, useStore } from '../store'
import { Avatar, BackButton, MustPrefer, StepBar, price } from '../components/Bits'
import { XIcon } from '../components/Icons'
import { GroupTable } from '../components/GroupTable'
import { CharlesFloat } from '../components/Charles'
import '../styles/setup.css'

export const TRIP_PREFS: { value: TripPref; label: string }[] = [
  { value: 'traditional', label: 'Eat traditionally' },
  { value: 'trendy', label: 'Trendy areas' },
  { value: 'local', label: 'Where locals eat' },
  { value: 'near', label: 'Close to where we stay' },
]

const BUDGETS: (Budget['maxPriceLevel'] | null)[] = [null, 1, 2, 3]

// the map only offers Barcelona, the one city in the prototype
const CITY_BOUNDS = L.latLngBounds([41.32, 2.05], [41.47, 2.25])
const round = (n: number) => Math.round(n * 1e5) / 1e5
const noEnter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') e.preventDefault() }

export const LockIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
)

/** A small map of the city. A tap moves the pin: the stay (H), or where you are right now. */
export function StayMap({ point, onPick, marker = 'stay', label = 'Map of Barcelona. Tap where you stay.', radiusKm }: {
  point: LatLng
  onPick: (p: LatLng) => void
  marker?: 'stay' | 'here'
  label?: string
  /** Draws a circle of this radius around the pin and keeps it in view. */
  radiusKm?: number
}) {
  const el = useRef<HTMLDivElement>(null)
  const pin = useRef<L.Marker | null>(null)
  const circle = useRef<L.Circle | null>(null)
  const map = useRef<L.Map | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const start = useRef(point)

  useEffect(() => {
    if (!el.current) return
    const p: L.LatLngExpression = [start.current.latitude, start.current.longitude]
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, maxBounds: CITY_BOUNDS, maxBoundsViscosity: 1, minZoom: 12 }).setView(p, 14)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(m)
    pin.current = L.marker(p, {
      icon: marker === 'here'
        ? L.divIcon({ className: '', html: '<div class="map-pin here"></div>', iconSize: [22, 22], iconAnchor: [11, 11] })
        : L.divIcon({ className: '', html: '<div class="map-pin hotel">H</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
      interactive: false,
      keyboard: false,
    }).addTo(m)
    map.current = m
    m.on('click', (e: L.LeafletMouseEvent) => {
      if (CITY_BOUNDS.contains(e.latlng)) pick.current({ latitude: round(e.latlng.lat), longitude: round(e.latlng.lng) })
    })
    // wait one frame so the container has its final size
    const t = setTimeout(() => m.invalidateSize(), 60)
    return () => { clearTimeout(t); m.remove(); pin.current = null; circle.current = null; map.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    pin.current?.setLatLng([point.latitude, point.longitude])
    // a pin set by a typed address can land outside the view: bring it back in
    const m = map.current
    if (m && !radiusKm && !m.getBounds().pad(-0.15).contains([point.latitude, point.longitude])) m.panTo([point.latitude, point.longitude], { animate: true })
  }, [point.latitude, point.longitude]) // eslint-disable-line react-hooks/exhaustive-deps

  // the circle follows the pin and the slider at once, and the map zooms so the whole circle shows
  useEffect(() => {
    const m = map.current
    if (!m) return
    if (!radiusKm) { circle.current?.remove(); circle.current = null; return }
    const c: L.LatLngExpression = [point.latitude, point.longitude]
    if (!circle.current) circle.current = L.circle(c, { radius: radiusKm * 1000, className: 'here-circle', interactive: false }).addTo(m)
    else circle.current.setLatLng(c).setRadius(radiusKm * 1000)
    m.fitBounds(circle.current.getBounds(), { padding: [12, 12], animate: true })
  }, [radiusKm, point.latitude, point.longitude])

  useEffect(() => {
    pin.current?.setIcon(marker === 'here'
      ? L.divIcon({ className: '', html: '<div class="map-pin here"></div>', iconSize: [22, 22], iconAnchor: [11, 11] })
      : L.divIcon({ className: '', html: '<div class="map-pin hotel">H</div>', iconSize: [30, 30], iconAnchor: [15, 15] }))
  }, [marker])

  return <div className="stay-map" ref={el} role="application" aria-label={label} />
}

/** Sets the stay: a new one, or a change worked out from the latest one. */
export type SetStay = (next: Stay | null | ((cur: Stay | null) => Stay | null)) => void

/**
 * Where the group stays, typed: an address, a street, a neighbourhood or a hotel name. The text is matched on the
 * phone against the streets and neighbourhoods of the data set; a tap on a match puts the pin there, and a tap on
 * the map moves it. A name nothing matches is kept and placed by hand. It holds no trip state of its own: the saved
 * trip (Our trip) and the draft in Charles's create-trip conversation both use it. `stay` null means nothing yet.
 */
export function StayPicker({ stay, onChange, bare }: { stay: Stay | null; onChange: SetStay; /** No heading: Charles already asked the question. */ bare?: boolean }) {
  const { restaurants } = useStore()
  const places = useMemo(() => knownPlaces(restaurants), [restaurants])
  const current = stay ? resolveStay(stay) : null
  const [text, setText] = useState(current?.label ?? '')
  const typed = text.trim()
  // suggestions show while the text is not the stay that is already set
  const open = typed.length >= 2 && typed !== current?.label
  const matches = open ? findPlaces(typed, places) : []
  const put = (label: string, at: LatLng) => {
    onChange({ kind: 'custom', label, latitude: at.latitude, longitude: at.longitude })
    setText(label)
  }
  return (
    <div className="field">
      {!bare && <label className="label" htmlFor="stay-address">Where are you staying?</label>}
      <input id="stay-address" className="input" aria-label={bare ? 'Where are you staying?' : undefined} placeholder="Address, street or neighbourhood" maxLength={60}
        autoComplete="off" spellCheck={false} value={text} onKeyDown={noEnter} onChange={(e) => setText(e.target.value)} />
      {open && (
        <ul className="place-list" aria-label="Places that match">
          {matches.map((m) => (
            <li key={`${m.kind}:${m.name}`}>
              <button type="button" className="place-row" onClick={() => put(stayLabel(typed, m), m)}>
                <b>{m.name}</b>
                <span className="tiny muted">{m.kind === 'area' ? 'Neighbourhood' : m.within}</span>
              </button>
            </li>
          ))}
          <li>
            {/* a hotel name or an address the data does not know: keep the words, place the pin by hand */}
            <button type="button" className="place-row" onClick={() => put(typed, current ?? resolveStay(null))}>
              <b>Use “{typed}”</b>
              <span className="tiny muted">{matches.length ? 'Set the pin on the map' : `I don't know it in ${TRIP_CITY}. Set the pin on the map`}</span>
            </button>
          </li>
        </ul>
      )}
      {current && !open && (
        <>
          <StayMap point={current} onPick={(p) => onChange({ kind: 'custom', label: current.label, ...p })} />
          <p className="small muted">Walking times start from the H. Not quite right? Tap the map to move it.</p>
        </>
      )}
    </div>
  )
}

/** The two dates of a trip. The last day is never before the first. */
export function DateFields({ from, to, onChange }: { from: string; to: string; onChange: (p: { from?: string; to?: string }) => void }) {
  return (
    <div className="row">
      <div className="field grow">
        <label htmlFor="from">From</label>
        <input id="from" className="input" type="date" value={from} onChange={(e) => onChange({ from: e.target.value })} />
      </div>
      <div className="field grow">
        <label htmlFor="to">To</label>
        <input id="to" className="input" type="date" value={to} min={from} onChange={(e) => onChange({ to: e.target.value })} />
      </div>
    </div>
  )
}

/** The shared trip: where the group stays and when. Charles asks for it when the trip is created, it is edited later in Our trip. */
export function TripFields() {
  const { state, set } = useStore()
  const trip = state.trip
  const patch = (p: Partial<typeof trip>) => set((s) => patchTrip(s, p))
  const setStay: SetStay = (next) => set((s) => {
    const stay = typeof next === 'function' ? next(s.trip.stay) : next
    return stay ? patchTrip(s, { stay }) : {}
  })
  return (
    <>
      <StayPicker stay={trip.stay} onChange={setStay} />
      <DateFields from={trip.from} to={trip.to} onChange={patch} />
    </>
  )
}

/** Everything the member typed for this trip, each with how strict it is. */
export const wishesOf = (p: PersonalTrip): Wish[] => p.wishes

const MAX_WISHES = 8

/** One row of one-tap ideas under a small label. Nothing is rendered when every idea is already picked. */
function IdeaRow({ label, ideas, onAdd }: { label: string; ideas: { key: string; label: string }[]; onAdd: (key: string) => void }) {
  if (ideas.length === 0) return null
  return (
    <div className="idea-group">
      <p className="idea-label">{label}</p>
      <ul className="idea-chips" aria-label={label}>
        {ideas.map((i) => (
          <li key={i.key}>
            <button type="button" className="idea" onClick={() => onAdd(i.key)}><span aria-hidden="true">+</span>{i.label}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// @hcai MM-04 Mood, own words and local dishes are one list: type anything or tap an idea, and everything picked sits in one row of removable chips
/**
 * What the member wants on this trip, in one field: type anything, or tap an idea (a mood, or a local dish
 * for the trip's city that at least one place has). Everything picked shows as one row of removable chips.
 */
export function WishesField() {
  const { state, set, restaurants } = useStore()
  const mine = personalOf(state, 'me')
  const patch = (p: Partial<PersonalTrip>) => set((s) => patchPersonal(s, 'me', p))
  const wishes = wishesOf(mine)
  const [text, setText] = useState('')
  const value = text.trim()
  const full = wishes.length >= MAX_WISHES
  // a new wish starts as Prefer: only the member can make it a Must
  const addWish = (w: string) => {
    if (!w || full || wishes.some((x) => x.text.toLowerCase() === w.toLowerCase())) return
    patch({ wishes: [...wishes, { text: w, must: false }] })
  }
  const setWishMust = (text: string, must: boolean) => patch({ wishes: wishes.map((x) => (x.text === text ? { ...x, must } : x)) })
  const setMoodMust = (p: TripPref, must: boolean) =>
    patch({ mustPrefs: must ? [...mine.mustPrefs.filter((x) => x !== p), p] : mine.mustPrefs.filter((x) => x !== p) })
  const add = () => { addWish(value); setText('') }
  const matches = (t: string) => restaurants.filter((r) => matchText(r, t)).length

  const picked: { key: string; label: string; note: string; must: boolean; onMust?: (must: boolean) => void; remove: () => void }[] = [
    ...mine.prefs.map((p) => ({ key: `mood:${p}`, label: TRIP_PREFS.find((t) => t.value === p)?.label ?? p, note: '',
      must: mine.mustPrefs.includes(p),
      // the walking circle on Restaurants is already the hard limit for distance, so "close by" stays a Prefer
      onMust: p === 'near' ? undefined : (must: boolean) => setMoodMust(p, must),
      remove: () => patch({ prefs: mine.prefs.filter((x) => x !== p), mustPrefs: mine.mustPrefs.filter((x) => x !== p) }) })),
    ...wishes.map((w) => {
      const n = matches(w.text)
      return { key: `wish:${w.text}`, label: w.text, note: n === 0 ? 'no match yet' : `${n}`, must: w.must,
        onMust: (must: boolean) => setWishMust(w.text, must),
        remove: () => patch({ wishes: wishes.filter((x) => x.text !== w.text) }) }
    }),
  ]
  const moods = TRIP_PREFS.filter((t) => !mine.prefs.includes(t.value)).map((t) => ({ key: t.value, label: t.label }))
  const local = full ? [] : localIdeas(TRIP_CITY, restaurants, wishes.map((w) => w.text)).slice(0, 6).map((d) => ({ key: d, label: d }))

  return (
    <div className="wishes">
      <div className="add-row">
        <input className="input" aria-label="Add anything you want on this trip" placeholder="Add anything, e.g. paella" value={text} maxLength={40}
          disabled={full} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        <button type="button" className="btn slim" disabled={!value || full} onClick={add}>Add</button>
      </div>
      {picked.length > 0 && (
        <>
          <ul className="wish-rows" aria-label="What you picked">
            {picked.map((p) => (
              <li key={p.key} className={p.must ? 'wish-row must' : 'wish-row'}>
                <span className="grow wish-text">
                  {p.label}
                  {p.note && <span className="picked-n" title="Places that match"> · {p.note === 'no match yet' ? p.note : `${p.note} places`}</span>}
                </span>
                {p.onMust ? <MustPrefer must={p.must} onChange={p.onMust} label={p.label} /> : <span className="mp-locked" title="The walking circle is the hard limit">Prefer</span>}
                <button type="button" className="picked-x" aria-label={`Remove ${p.label}`} onClick={p.remove}><XIcon size={14} /></button>
              </li>
            ))}
          </ul>
          <p className="tiny muted">
            <b>Prefer</b> moves matching places up, only for you. <b>Must</b> keeps only places that have it, for the whole
            group. Nobody sees that it is yours.
          </p>
        </>
      )}
      {/* one compact row of ideas for the trip's city: its dishes first, then the moods */}
      <IdeaRow label={`Ideas for ${TRIP_CITY}`} ideas={[...local.map((i) => ({ ...i, key: `dish:${i.key}` })), ...moods.map((i) => ({ ...i, key: `mood:${i.key}` }))]}
        onAdd={(k) => k.startsWith('mood:') ? patch({ prefs: [...mine.prefs, k.slice(5) as TripPref] }) : addWish(k.slice(5))} />
    </div>
  )
}

/** This member's own wishes for the trip and their budget. Never shown to the group. */
export function PersonalTripFields() {
  const { state, set } = useStore()
  const mine = personalOf(state, 'me')
  const patch = (p: Partial<PersonalTrip>) => set((s) => patchPersonal(s, 'me', p))
  return (
    <>
      <WishesField />
      <div className="field">
        <span className="label" id="budget-label">Budget</span>
        <div className="chips" role="radiogroup" aria-labelledby="budget-label">
          {BUDGETS.map((b) => (
            <button key={b ?? 'any'} type="button" role="radio" className="chip" aria-label={b === null ? 'Any price' : `Up to ${price(b)}`}
              aria-checked={(mine.budget?.maxPriceLevel ?? null) === b}
              onClick={() => patch({ budget: b === null ? null : { maxPriceLevel: b, must: mine.budget?.must ?? false } })}>
              {b === null ? 'Any' : price(b)}
            </button>
          ))}
          {mine.budget && <MustPrefer must={mine.budget.must} label="Budget" onChange={(must) => patch({ budget: { ...mine.budget!, must } })} />}
        </div>
        <p className="small muted">
          {!mine.budget ? 'Your top price.' : mine.budget.must ? 'Pricier places are left out for the whole group. Nobody sees that it is your budget.' : 'Your top price. Pricier places move down for you.'}
        </p>
      </div>
    </>
  )
}

/** The one trip that exists in the prototype. A real backend would look codes up. */
export const DEMO_TRIP = {
  code: 'BCN-2611', city: 'Barcelona', from: '2026-11-20', to: '2026-11-23', invitedBy: 'mia',
  stay: { kind: 'area', id: 'gotic' } as Stay,
}

const day = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const newCode = () => 'BCN-' + Math.random().toString(36).slice(2, 6).toUpperCase()
// no backend: any well-formed code counts as an existing trip
const validCode = (code: string) => /^BCN-[A-Z0-9]{4}$/.test(code)
// from the page's own address, so the link also works when the app is opened from disk (no origin there)
const inviteLink = (code: string) => `${location.href.split(/[?#]/)[0]}?join=${encodeURIComponent(code)}`

/** Step 2: accept an invite, enter a code, or start a new trip. */
export function TripEntry() {
  const { state, set } = useStore()
  const { members } = useGroup()
  const others = members.filter((m) => m.simulated)
  const inviter = others.find((m) => m.id === DEMO_TRIP.invitedBy) ?? others[0]
  const linked = new URLSearchParams(location.search).get('join')?.toUpperCase() ?? ''
  const fromLink = validCode(linked) ? linked : ''
  const [code, setCode] = useState(fromLink)
  const [error, setError] = useState('')

  const join = (c: string) =>
    set({ stage: 'intro-wishes', trip: { ...state.trip, code: c, role: 'guest', stay: DEMO_TRIP.stay, from: DEMO_TRIP.from, to: DEMO_TRIP.to } })
  const submitCode = () => {
    const c = code.trim().toUpperCase()
    if (validCode(c)) join(c)
    else setError(`No trip with the code ${c}. Check it with the person who invited you.`)
  }

  return (
    <div className="screen">
      <div className="stack" style={{ gap: 24 }}>
        <div className="stack" style={{ gap: 8 }}>
          <BackButton onClick={() => set({ stage: 'intro-trip' })} />
          <StepBar step={2} />
          <p className="eyebrow">Step 2 of 4</p>
          <h1 className="title">Start or join a trip</h1>
          <p className="small muted">Two ways in: join the trip a friend started, or start one yourself and invite the others.</p>
        </div>

        {/* two paths with equal weight, so nobody mistakes an invite for a trip they are creating: join a friend's trip (invite or code), or start your own */}
        <section className="card stack" aria-labelledby="join-h">
          <h2 className="h2" id="join-h">Join a trip</h2>
          {/* without a link, the prototype shows a demo invite in place of the link a friend would send */}
          <p className="eyebrow">{fromLink ? `You opened an invite link · Trip ${fromLink}` : 'Demo invite'}</p>
          <div className="row">
            <Avatar member={inviter} />
            <div className="grow">
              <p className="strong" id="invite-h">{inviter.name} invited you to {DEMO_TRIP.city}</p>
              <p className="small muted">{day(DEMO_TRIP.from)} to {day(DEMO_TRIP.to)} · {others.length} people already in</p>
            </div>
          </div>
          <div className="row" style={{ gap: 4 }}>
            {others.map((m) => <Avatar key={m.id} member={m} small />)}
            <span className="small muted" style={{ marginLeft: 6 }}>{others.map((m) => m.name).join(', ')}</span>
          </div>
          {!fromLink && <p className="tiny muted">In this prototype, {inviter.name}'s invite stands in for the link a friend sends you.</p>}
          <button className="btn primary" onClick={() => join(fromLink || DEMO_TRIP.code)}>Join {inviter.name}'s trip</button>

          <form className="field" onSubmit={(e) => { e.preventDefault(); submitCode() }}>
            <label htmlFor="code">Or type a trip code</label>
            <div className="row">
              <input id="code" className="input grow" value={code} placeholder="BCN-0000" autoCapitalize="characters" autoComplete="off"
                aria-invalid={error ? true : undefined} aria-describedby={error ? 'code-error' : undefined}
                onChange={(e) => { setCode(e.target.value.toUpperCase()); setError('') }} />
              <button className="btn" style={{ width: 'auto', background: 'var(--bg)' }} disabled={!code.trim()}>Join</button>
            </div>
            {error && <p id="code-error" role="alert" className="small" style={{ color: 'var(--crimson-text)' }}>{error}</p>}
          </form>
        </section>

        <section className="card stack" aria-labelledby="start-h">
          <h2 className="h2" id="start-h">Start a trip</h2>
          <p className="small muted">You set where you stay and the dates, then invite your friends.</p>
          {/* nothing is created here: Charles asks where and when first. A trip already started is picked up again, not made twice */}
          <button className="btn" style={{ background: 'var(--bg)' }} onClick={() => set({ stage: state.trip.role === 'owner' && state.trip.code ? 'invite' : 'create' })}>
            Start a new trip
          </button>
        </section>
      </div>
    </div>
  )
}

/** Code, link and share button. Used in the invite step and on the Our trip tab. */
export function InviteCard({ code }: { code: string }) {
  const [status, setStatus] = useState('')
  const link = inviteLink(code)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setStatus('Invite link copied.')
    } catch {
      setStatus(`Copy this link: ${link}`)
    }
  }
  const share = async () => {
    try {
      await navigator.share({ title: 'Charles', text: `Join our trip with the code ${code}`, url: link })
    } catch {
      /* closed the share sheet: nothing to do */
    }
  }
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div>
        <p className="eyebrow">Trip code</p>
        <p className="trip-code">{code}</p>
      </div>
      <div className="row">
        <button className="btn primary" onClick={copy}>Copy invite link</button>
        {typeof navigator.share === 'function' && <button className="btn" style={{ background: 'var(--bg)' }} onClick={share}>Share</button>}
      </div>
      <p className="small muted" role="status">{status || 'Friends open the link or type the code after creating their profile.'}</p>
    </div>
  )
}

/** Who has joined so far. Prototype: the simulated friends accept one after the other. */
export function JoinedList() {
  const { members } = useGroup()
  const others = members.filter((m) => m.simulated)
  const [joined, setJoined] = useState(0)
  useEffect(() => {
    if (joined >= others.length) return
    const t = setTimeout(() => setJoined(joined + 1), 1100)
    return () => clearTimeout(t)
  }, [joined, others.length])
  return (
    <section className="stack" aria-labelledby="joined-h" style={{ gap: 12 }}>
      <h2 className="h2" id="joined-h" aria-live="polite">{joined} of {others.length} friends joined</h2>
      <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
        {others.map((m, i) => (
          <li key={m.id} className="row" style={{ opacity: i < joined ? 1 : 0.45 }}>
            <Avatar member={m} />
            <span className="grow strong">{m.name}</span>
            <span className="small muted">{i < joined ? 'Joined' : 'Invited'}</span>
          </li>
        ))}
      </ul>
      <p className="small muted">In this prototype the friends are simulated and join by themselves.</p>
    </section>
  )
}

/** The trip as someone who joined sees it: filled in by the person who started it. */
function TripGiven({ by }: { by: string }) {
  const { state } = useStore()
  const { hotel } = useGroup()
  return (
    <section className="card trip-given" aria-labelledby="given-h">
      <div className="row between">
        <h2 className="h2" id="given-h">The trip</h2>
        <span className="small muted">Set by {by}</span>
      </div>
      <dl>
        <dt>Stay</dt><dd>Barcelona · {hotel.label}</dd>
        <dt>Dates</dt><dd>{day(state.trip.from)} to {day(state.trip.to)}</dd>
      </dl>
      <p className="small muted">The group can change it later in Our trip.</p>
    </section>
  )
}

/** Step 3: the shared trip as a summary (set by its starter in Charles's conversation), then this person's own wishes. */
export function TripDetails() {
  const { state, set } = useStore()
  const { members } = useGroup()
  const owner = state.trip.role === 'owner'
  const starter = members.find((m) => m.id === DEMO_TRIP.invitedBy) ?? members.find((m) => m.simulated)
  return (
    <form className="screen-form" onSubmit={(e) => { e.preventDefault(); set({ stage: 'intro-app' }) }}>
      <CharlesFloat on={JSON.stringify(personalOf(state, 'me'))} />
      <div className="screen">
        <div className="stack" style={{ gap: 28 }}>
          <div className="stack" style={{ gap: 8 }}>
            <BackButton onClick={() => set({ stage: 'intro-wishes' })} />
            <StepBar step={3} />
            <p className="eyebrow">Step 3 of 4 · Trip {state.trip.code}</p>
            <h1 className="title">{owner ? 'Your trip is set' : 'You are in'}</h1>
          </div>

          {/* the starter already told Charles where and when, a joiner gets it filled in: both see the same summary */}
          <TripGiven by={owner ? 'you' : (starter?.name ?? 'the group')} />

          {/* @hcai AMR-05 Trip preferences, own words and budget, each a Must or a Prefer, sit apart from the shared trip under "Only you see yours", and the group only ever sees the combined ranking */}
          <section className="setup-section" aria-labelledby="mine-h">
            <div className="setup-section-head">
              <h2 className="h2" id="mine-h">What do you wish for this trip?</h2>
              <p className="privacy-hint"><LockIcon />Everyone sets their own. Only you see yours.</p>
            </div>
            <PersonalTripFields />
          </section>
        </div>
      </div>
      <div className="screen-foot">
        <button className="btn primary">Done</button>
      </div>
    </form>
  )
}

/** Step 4: setup is done. Straight to swiping, or first a look at the trip. */
export function ReadyStep({ onDone }: { onDone: (to: 'trip' | 'swipe') => void }) {
  const { state, set } = useStore()
  const { members, hotel } = useGroup()
  return (
    <div className="screen-form">
      <div className="screen">
        <div className="stack" style={{ gap: 8 }}>
          <BackButton onClick={() => set({ stage: 'details' })} />
          <StepBar step={4} />
          <p className="eyebrow">Step 4 of 4 · Trip {state.trip.code}</p>
        </div>
        <div className="ready">
          <GroupTable members={members} size={190} seat={42} animateKey="ready" />
          <h1 className="title">You're all set!</h1>
          <p className="muted">Ready to swipe? Every swipe teaches the app your taste.</p>
          <p className="small muted">Barcelona · {hotel.label} · {members.length} people</p>
        </div>
      </div>
      <div className="screen-foot">
        <div className="stack" style={{ gap: 10 }}>
          <button className="btn primary" onClick={() => onDone('swipe')}>Start swiping</button>
          <button className="btn" onClick={() => onDone('trip')}>Group overview</button>
        </div>
      </div>
    </div>
  )
}
