import { useMemo, useState } from 'react'
import { restaurantSource } from '../data/source'
import { personalOf, useGroup, useStore } from '../store'
import { confidence } from '../model/learn'
import { groupPlaces } from '../model/rank'
import { Avatar, Fold, price, swipes, tripDates } from '../components/Bits'
import { ConfidenceDots } from '../components/ConfidenceDots'
import { MiniMap } from '../components/MiniMap'
import { InviteCard, LockIcon, PersonalTripFields, TRIP_PREFS, TripFields, wishesOf } from './JoinTrip'
import { ChevronIcon } from '../components/Icons'

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** The trip: where the group stays and the places around it, your own wishes for it, and the people. */
export function TripScreen() {
  const { state, restaurants } = useStore()
  const { members, hotel } = useGroup()
  const [editing, setEditing] = useState(false)
  const places = useMemo(() => groupPlaces(restaurants, members), [restaurants, members])
  const [wishesOpen, setWishesOpen] = useState(false)
  // what is set, in a few words, so the closed row is still useful: "Paella, Where locals eat · up to $$"
  const mine = personalOf(state, 'me')
  const wishSummary = [
    [
      ...wishesOf(mine).map((w) => (w.must ? `${w.text} (must)` : w.text)),
      ...mine.prefs.map((p) => { const l = TRIP_PREFS.find((t) => t.value === p)?.label ?? p; return mine.mustPrefs.includes(p) ? `${l} (must)` : l }),
    ].join(', '),
    mine.budget ? `up to ${price(mine.budget.maxPriceLevel)}${mine.budget.must ? ' (must)' : ''}` : '',
  ].filter(Boolean).join(' · ')
  const spots = useMemo(() => places.map((r) => r.location), [places])
  return (
    <div className="screen">
      <div className="stack" style={{ gap: 24 }}>
        <h1 className="title">Our trip</h1>

        <section className="stack" aria-label="Trip" style={{ gap: 12 }}>
          <div className="card stack">
            <div className="row between">
              <div>
                <p className="eyebrow">Trip {state.trip.code}</p>
                <p className="h2">Barcelona · {hotel.label}</p>
                <p className="small muted">{[tripDates(state.trip.from, state.trip.to), `${members.length} people`].filter(Boolean).join(' · ')}</p>
              </div>
              <button className="btn slim" style={{ background: 'var(--bg)' }} aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</button>
            </div>
            {editing && <TripFields />}
          </div>
          <div className="trip-map">
            <MiniMap stay={hotel} others={spots} bottomInset={44}
              label={`Map: ${places.length} places around ${hotel.label}, where your group stays`} />
            <div className="trip-legend" aria-hidden="true">
              <span><i className="h" />Your stay</span>
              <span><i />{places.length} places for your group</span>
            </div>
          </div>
        </section>

        {/* private: the member's own wishes for this trip, never shown to the group */}
        <section className="private-box" aria-labelledby="mine-h" data-tour="wishes">
          {/* closed by default: one line says what is set, a tap opens the field */}
          <button type="button" className="private-head" aria-expanded={wishesOpen} aria-controls="mine-body" onClick={() => setWishesOpen(!wishesOpen)}>
            <span className="grow stack" style={{ gap: 4 }}>
              <span className="h2" id="mine-h">What do you wish for this trip?</span>
              <span className="privacy-hint"><LockIcon />{wishSummary || 'Only you see yours.'}</span>
            </span>
            <ChevronIcon size={18} style={{ flex: 'none', transform: wishesOpen ? 'rotate(90deg)' : undefined }} />
          </button>
          {wishesOpen && <div id="mine-body" className="stack" style={{ gap: 14 }}><PersonalTripFields /></div>}
        </section>

        <section className="stack" aria-labelledby="members-h" data-tour="people">
          <h2 className="h2" id="members-h">{members.length} people</h2>
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
            {members.map((m) => {
              const c = confidence(m.swipes.length)
              return (
                <li key={m.id} className="row">
                  <Avatar member={m} />
                  <div className="grow">
                    <p className="strong">{m.id === 'me' ? `${m.name} (you)` : m.name}</p>
                    <p className="small muted">
                      {m.id === 'me'
                        ? cap([...m.diets.map((d) => (m.preferDiets?.includes(d) ? `${d} (prefer)` : d)), ...(m.customDiets ?? []), ...[...m.allergies, ...(m.customAllergies ?? [])].map((a) => `no ${a}`)].join(', ')) || 'No restrictions'
                        : m.sharesReasons ? 'Shares their reasons' : 'Keeps their reasons private'}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p className="small strong">{swipes(m.swipes.length)}</p>
                    <p className="conf tiny muted" style={{ justifyContent: 'flex-end' }}><ConfidenceDots level={c.level} />{c.label}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="stack" aria-labelledby="invite-h" style={{ gap: 12 }} data-tour="invite">
          <h2 className="h2" id="invite-h">Invite people</h2>
          <InviteCard code={state.trip.code} />
        </section>

        {/* the two long texts open on a tap, so the tab is first about the trip and the people */}
        <section className="stack" aria-label="More about the app" style={{ gap: 10 }}>
          <Fold title="How the ranking works">
          <ul className="stack small" style={{ margin: 0, paddingLeft: 18, gap: 8 }}>
            <li>The app learns from each like and skip: cuisine, vibe, price, distance and rating. It never looks at who you are.</li>
            <li>Each person gets their own guess per place. The group score is the plain average, or the lowest guess if your group chose “nobody left unhappy”. Everyone counts the same under both.</li>
            <li>Every diet, wish and budget is a Must or a Prefer, and each person sets their own. Allergies are always a Must. A Must removes a place for everyone, without saying whose it was. A Prefer only moves places up or down for that person.</li>
            <li>You see your own reasons. Other people's reasons are only counted, unless they chose to share them by name.</li>
            <li>It is a guess, and a rough one with few swipes. Filter people, re-rank for yourself, or pin a place to overrule it.</li>
            <li>In the list, the bar compares each place with the best and the worst one, so small differences show.</li>
            <li>“Book early first” only groups the list by how early you have to reserve. Inside each group the order stays the same.</li>
          </ul>
          </Fold>
          <Fold title="About this data">
            <p className="small muted">{restaurantSource.note}</p>
          </Fold>
        </section>
      </div>
    </div>
  )
}
