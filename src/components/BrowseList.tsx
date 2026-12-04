import { useMemo, useState } from 'react'
import type { Member, Place, Restaurant } from '../types'
import { CUISINE_LABEL, distanceKm } from '../model/features'
import { leadOf } from '../model/booking'
import { conflictsFor, swipeOn } from '../model/rank'
import { price, walk } from './Bits'
import { LeadLine } from './RankRow'
import { ChevronIcon, HeartIcon, StarIcon, WalkIcon } from './Icons'

export type BrowseSort = 'near' | 'cheap' | 'rated' | 'name'

const SORTS: { value: BrowseSort; label: string }[] = [
  { value: 'near', label: 'Closest' },
  { value: 'cheap', label: 'Cheapest' },
  { value: 'rated', label: 'Top rated' },
  { value: 'name', label: 'A to Z' },
]

/** Plain facts only: the order comes from the sort the member picked, never from the model. */
export function sortPlaces(list: Restaurant[], sort: BrowseSort, from: Place): Restaurant[] {
  const by: Record<BrowseSort, (a: Restaurant, b: Restaurant) => number> = {
    near: (a, b) => distanceKm(from, a.location) - distanceKm(from, b.location),
    cheap: (a, b) => a.priceLevel - b.priceLevel || distanceKm(from, a.location) - distanceKm(from, b.location),
    rated: (a, b) => b.rating - a.rating || b.userRatingCount - a.userRatingCount,
    name: (a, b) => a.displayName.localeCompare(b.displayName),
  }
  return [...list].sort(by[sort])
}

/** The places split into those everyone can eat at and the rest, each in the chosen order. */
export function browsePlaces(restaurants: Restaurant[], members: Member[], sort: BrowseSort, from: Place) {
  const ok = (r: Restaurant) => members.every((m) => conflictsFor(r, m, 'eat').length === 0)
  const sorted = sortPlaces(restaurants, sort, from)
  return { open: sorted.filter(ok), closed: sorted.filter((r) => !ok(r)) }
}

interface Props {
  restaurants: Restaurant[]
  members: Member[]
  viewer: Member
  from: Place
  sort: BrowseSort
  onSort: (s: BrowseSort) => void
  onOpen: (id: string) => void
  /** A line for a place this member booked, or undefined. */
  booked?: (id: string) => string | undefined
}

// @hcai HCAI-02 All places is the way out of the model: every place in the circle in one list, in an order the member picks from plain facts (distance, price, rating, name), no score and no bar
/** Every place, unranked, for exploring on your own. */
export function BrowseList({ restaurants, members, viewer, from, sort, onSort, onOpen, booked }: Props) {
  const [showClosed, setShowClosed] = useState(false)
  const { open, closed } = useMemo(() => browsePlaces(restaurants, members, sort, from), [restaurants, members, sort, from])
  const row = (r: Restaurant, off = false) => (
    <BrowseRow key={r.id} r={r} km={distanceKm(from, r.location)} liked={swipeOn(viewer, r.id) === true} off={off} booked={booked?.(r.id)} onOpen={() => onOpen(r.id)} />
  )
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="stack" style={{ gap: 6 }}>
        <p className="label" id="sort-h">Sort by</p>
        <SortChips value={sort} onChange={onSort} />
      </div>
      <p className="tiny muted">Places your whole group can eat at. No ranking, just {SORTS.find((s) => s.value === sort)!.label.toLowerCase()} first.</p>
      <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 10 }}>{open.map((r) => row(r))}</ul>
      {closed.length > 0 && (
        <div className="card stack" style={{ gap: 10 }}>
          {/* @hcai FAIR-10 Places someone cannot eat at stay visible for exploring, greyed out, and never say whose diet or allergy it is */}
          <button className="row between" style={{ background: 'none', border: 0, padding: 0, minHeight: 44, width: '100%', textAlign: 'left' }}
            aria-expanded={showClosed} onClick={() => setShowClosed(!showClosed)}>
            <span className="stack" style={{ gap: 2 }}>
              <span className="strong">{closed.length} places not for everyone</span>
              <span className="tiny muted">A diet or allergy in your group rules them out.</span>
            </span>
            <ChevronIcon size={20} style={{ transform: showClosed ? 'rotate(90deg)' : undefined }} />
          </button>
          {showClosed && <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 10 }}>{closed.map((r) => row(r, true))}</ul>}
        </div>
      )}
    </div>
  )
}

function SortChips({ value, onChange }: { value: BrowseSort; onChange: (s: BrowseSort) => void }) {
  return (
    <div className="chips scroll" role="radiogroup" aria-labelledby="sort-h">
      {SORTS.map((s) => (
        <button key={s.value} type="button" role="radio" className="chip" aria-checked={value === s.value} onClick={() => onChange(s.value)}>
          {s.label}
        </button>
      ))}
    </div>
  )
}

function BrowseRow({ r, km, liked, off, booked, onOpen }: { r: Restaurant; km: number; liked: boolean; off: boolean; booked?: string; onOpen: () => void }) {
  return (
    <li>
      <button className={off ? 'rank-row browse off' : 'rank-row browse'} onClick={onOpen}>
        <img className="thumb" src={r.photos[0].src} alt="" loading="lazy" />
        <span className="grow stack" style={{ gap: 4 }}>
          <span className="rank-name">
            {r.displayName}
            {liked && <span className="liked-mark" role="img" aria-label="You liked this"><HeartIcon size={14} /></span>}
          </span>
          <span className="meta">
            <span>{CUISINE_LABEL[r.primaryType]}</span>
            <span aria-label={`Price level ${r.priceLevel} of 4`}>{price(r.priceLevel)}</span>
            <span className="fact"><StarIcon size={12} />{r.rating.toFixed(1)}</span>
          </span>
          <span className="meta"><span className="fact"><WalkIcon size={14} />{walk(km)}</span></span>
          {booked ? <span className="booked-tag">{booked}</span> : <LeadLine lead={leadOf(r)} />}
        </span>
      </button>
    </li>
  )
}

