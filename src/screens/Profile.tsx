import { useEffect, useState } from 'react'
import type { Allergy, Diet } from '../types'
import { deleteProfile, eraseLearning, startNewTrip, useGroup, useStore } from '../store'
import { resolveStay } from '../data/source'
import { VISIT_STRENGTH, confidence, tasteProfile } from '../model/learn'
import { visitLine } from '../model/visit'
import { featureLabel } from '../model/features'
import { motion } from 'framer-motion'
import { ACCESSORIES, CHARACTERS, FoodAvatar, avatarId, avatarParts } from '../components/FoodAvatar'
import { Avatar, BackButton, MustPrefer, StepBar, Switch, swipes, tripDates } from '../components/Bits'
import { XIcon } from '../components/Icons'
import { CharlesFloat } from '../components/Charles'
import { ConfidenceDots } from '../components/ConfidenceDots'

const DIETS: { value: Diet; label: string }[] = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'halal', label: 'Halal' },
  { value: 'gluten-free', label: 'Gluten-free' },
]
const ALLERGIES: { value: Allergy; label: string }[] = [
  { value: 'gluten', label: 'Gluten' },
  { value: 'nuts', label: 'Nuts' },
  { value: 'shellfish', label: 'Shellfish' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'eggs', label: 'Eggs' },
]

// words people type for an option that already exists: typing one switches that option on instead of adding a copy
const DIET_ALIASES: Record<string, Diet> = {
  veggie: 'vegetarian', 'plant-based': 'vegan', 'plant based': 'vegan', pescetarian: 'pescatarian',
  coeliac: 'gluten-free', celiac: 'gluten-free', 'no gluten': 'gluten-free',
}
const ALLERGY_ALIASES: Record<string, Allergy> = {
  peanut: 'nuts', peanuts: 'nuts', nut: 'nuts', 'tree nuts': 'nuts', almonds: 'nuts', hazelnuts: 'nuts',
  milk: 'dairy', lactose: 'dairy', egg: 'eggs', wheat: 'gluten', coeliac: 'gluten', celiac: 'gluten',
  shrimp: 'shellfish', prawns: 'shellfish', crab: 'shellfish', lobster: 'shellfish', mussels: 'shellfish',
}

/**
 * The fixed options as an even grid of toggles, then the member's own entries, then a "+ Add" pill that opens
 * a field in place. A typed word that names a fixed option switches that option on.
 */
// @hcai NOR-05 Own-words diets and allergies are kept and shown, but marked as not checked against places, since places only list the fixed options
function PickGrid<T extends string>({ label, addLabel, placeholder, options, aliases, selected, onChange, custom, onCustom }: {
  label: string
  addLabel: string
  placeholder: string
  options: { value: T; label: string }[]
  aliases: Record<string, T>
  selected: T[]
  onChange: (next: T[]) => void
  custom: string[]
  onCustom: (next: string[]) => void
}) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const toggle = (v: T) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v])
  const commit = () => {
    const t = text.trim()
    const key = t.toLowerCase()
    const known = options.find((o) => o.value === key || o.label.toLowerCase() === key)?.value ?? aliases[key]
    if (known) { if (!selected.includes(known)) onChange([...selected, known]) }
    else if (t && !custom.some((c) => c.toLowerCase() === key)) onCustom([...custom, t[0].toUpperCase() + t.slice(1)])
    setText('')
    setAdding(false)
  }
  return (
    <div className="field">
      <span className="label" id={`${label}-h`}>{label}</span>
      <div className="pick-grid" role="group" aria-labelledby={`${label}-h`}>
        {options.map((o) => (
          <button key={o.value} type="button" className="pick" aria-pressed={selected.includes(o.value)} onClick={() => toggle(o.value)}>{o.label}</button>
        ))}
        {custom.map((c) => (
          <span key={c} className="pick own" aria-label={`${c}, your own`}>
            <span className="pick-text">{c}</span>
            <button type="button" className="pick-x" aria-label={`Remove ${c}`} onClick={() => onCustom(custom.filter((x) => x !== c))}><XIcon size={14} /></button>
          </span>
        ))}
        {!adding && (
          <button type="button" className="pick add" onClick={() => setAdding(true)}><span aria-hidden="true">+</span> Add</button>
        )}
        {adding && (
          <div className="pick-input">
            <input className="input" autoFocus aria-label={addLabel} placeholder={placeholder} value={text} maxLength={30}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); commit() }
                if (e.key === 'Escape') { setText(''); setAdding(false) }
              }} />
            <button type="button" className="btn slim primary" disabled={!text.trim()} onClick={commit}>Add</button>
            <button type="button" className="btn slim" onClick={() => { setText(''); setAdding(false) }}>Cancel</button>
          </div>
        )}
      </div>
      {custom.length > 0 && (
        <p className="tiny muted">Restaurants here don't list {custom.join(', ').toLowerCase()}, so the app can't check it. Mention it when you book.</p>
      )}
    </div>
  )
}

const pickOne =<T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)]
const randomAvatar = () => avatarId(pickOne(CHARACTERS).id, pickOne(ACCESSORIES).id)

function PersonFields() {
  const { state, set } = useStore()
  // the character builder is one tap away, so the screen first shows a face, a name and the food questions
  const [choosing, setChoosing] = useState(false)
  const { character, accessory } = avatarParts(state.avatar)
  const pick = (c: string, a: string) => set({ avatar: avatarId(c, a) })
  return (
    <>
      <div className="field">
        <div className="avatar-stage">
          <motion.span key={state.avatar} className="avatar-big" style={{ background: character?.bg ?? 'var(--surface)' }}
            initial={{ scale: 0.7, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 14 }}>
            {character ? <FoodAvatar id={state.avatar} /> : <span aria-hidden="true">{state.name.trim()[0]?.toUpperCase() || '?'}</span>}
          </motion.span>
          <p className="small muted" aria-live="polite">
            {character
              ? `${character.label}${accessory ? ` with ${ACCESSORIES.find((x) => x.id === accessory)?.label.toLowerCase()}` : ''}`
              : 'No character yet.'}
          </p>
          <div className="row" style={{ gap: 24 }}>
            <button type="button" className="link" onClick={() => set({ avatar: randomAvatar() })}>Surprise me</button>
            <button type="button" className="link" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
              {choosing ? 'Done' : 'Choose my own'}
            </button>
          </div>
        </div>
        {choosing && (
          <>
            <div className="avatar-grid" role="radiogroup" aria-label="Your avatar">
              {CHARACTERS.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={character?.id === c.id} aria-label={c.label}
                  className="avatar-pick" style={{ background: c.bg }} onClick={() => pick(c.id, accessory)}>
                  <FoodAvatar id={c.id} still />
                </button>
              ))}
            </div>
            {character && (
              <>
                <span className="label" id="acc-label" style={{ marginTop: 8 }}>Dress it up</span>
                <div className="chips scroll" role="radiogroup" aria-labelledby="acc-label" style={{ paddingTop: 12, paddingBottom: 6 }}>
                  {ACCESSORIES.map((a) => (
                    <button key={a.id} type="button" role="radio" aria-checked={accessory === a.id} aria-label={a.label}
                      className="avatar-pick acc" style={{ background: character.bg }} onClick={() => pick(character.id, a.id)}>
                      <FoodAvatar id={avatarId(character.id, a.id)} still />
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
      <div className="field">
        <label htmlFor="name">Your first name</label>
        <input id="name" className="input" value={state.name} autoComplete="given-name"
          onChange={(e) => set({ name: e.target.value })} />
      </div>
      <PickGrid label="Diet" addLabel="Add a diet" placeholder="e.g. kosher" options={DIETS} aliases={DIET_ALIASES}
        selected={state.diets} onChange={(diets) => set((s) => ({ diets, preferDiets: s.preferDiets.filter((d) => diets.includes(d)) }))}
        custom={state.customDiets} onCustom={(customDiets) => set({ customDiets })} />
      <PickGrid label="Allergies" addLabel="Add an allergy" placeholder="e.g. sesame" options={ALLERGIES} aliases={ALLERGY_ALIASES}
        selected={state.allergies} onChange={(allergies) => set({ allergies })}
        custom={state.customAllergies} onCustom={(customAllergies) => set({ customAllergies })} />
      {state.diets.length + state.allergies.length > 0 && (
        <div className="field">
          <span className="label">How strict?</span>
          <ul className="strict-list">
            {state.diets.map((d) => {
              const label = DIETS.find((x) => x.value === d)?.label ?? d
              return (
                <li key={d}>
                  <span className="grow">{label}</span>
                  <MustPrefer must={!state.preferDiets.includes(d)} label={label}
                    onChange={(must) => set((s) => ({ preferDiets: must ? s.preferDiets.filter((x) => x !== d) : [...s.preferDiets, d] }))} />
                </li>
              )
            })}
            {state.allergies.map((a) => {
              const label = ALLERGIES.find((x) => x.value === a)?.label ?? a
              return <li key={a}><span className="grow">{label}</span><MustPrefer must locked label={label} /></li>
            })}
          </ul>
        </div>
      )}
      <p className="note">
        A <b>Must</b> hides places that don't have it, for the whole group. A <b>Prefer</b> ("vegetarian, but fish is fine")
        only moves those places down for you. Allergies are always a Must. The group sees that a place is ruled out, never by whom.
      </p>
    </>
  )
}

export function ProfileSetup() {
  const { state, set } = useStore()
  // a new member starts with a random character, so the first screen asks for less
  useEffect(() => {
    if (!state.avatar) set({ avatar: randomAvatar() })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form className="screen-form" onSubmit={(e) => { e.preventDefault(); set({ stage: 'intro-trip' }) }}>
      {/* Charles stays with you: a small round window that floats in the corner while you fill this in */}
      <CharlesFloat on={[...state.diets, ...state.allergies, ...state.customDiets, ...state.customAllergies].join()} />
      <div className="screen">
        <div className="stack" style={{ gap: 24 }}>
          <div className="stack" style={{ gap: 8 }}>
            <BackButton onClick={() => set({ stage: 'intro' })} />
            <StepBar step={1} />
            <p className="eyebrow">Step 1 of 4</p>
            <h1 className="title">Tell Charles about you and your diet</h1>
          </div>
          <PersonFields />
        </div>
      </div>
      <div className="screen-foot">
        <button className="btn primary" disabled={!state.name.trim()}>Continue</button>
      </div>
    </form>
  )
}

export function ProfileScreen() {
  const { state, set, restaurants } = useStore()
  const { members, weights, actor, hotel } = useGroup()
  const [confirm, setConfirm] = useState<'erase' | 'delete' | null>(null)
  const [editing, setEditing] = useState(false)
  const [newTrip, setNewTrip] = useState(false)
  const taste = tasteProfile(weights[actor.id])
  const likes = taste.filter((t) => t.weight > 0).slice(0, 8)
  const skips = taste.filter((t) => t.weight < 0).reverse().slice(0, 8)
  const conf = confidence(actor.swipes.length)
  const been = Object.values(state.visits)
    .filter((v) => v.by === actor.id && v.status === 'rated')
    .map((v) => ({ v, r: restaurants.find((x) => x.id === v.restaurantId) }))
    .filter((x): x is { v: (typeof x)['v']; r: NonNullable<(typeof x)['r']> } => !!x.r)
  const forget = (feature: string) =>
    set((s) => ({ muted: { ...s.muted, [actor.id]: [...(s.muted[actor.id] ?? []), feature] } }))

  return (
    <div className="screen">
      <div className="stack" style={{ gap: 24 }}>
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="title">Profile</h1>
          <p className="scope-hint">Your diet and allergies count for all your trips. Wishes for one trip, like local food, no pizza or healthy, go under Our trip.</p>
        </div>

        {/* one summary row, and the full form only while editing */}
        <section className="stack" aria-label="About you" data-tour="you">
          <h2 className="h2">About you</h2>
          <div className="card row" style={{ alignItems: 'flex-start' }}>
            <Avatar member={{ name: state.name || 'You', color: '#E0144C', avatar: state.avatar }} />
            <div className="grow">
              <p className="strong">{state.name || 'You'}</p>
              {state.diets.length + state.allergies.length + state.customDiets.length + state.customAllergies.length === 0
                ? <p className="small muted">No diet or allergies</p>
                : <ul className="pref-chips" aria-label="Your diet and allergies" style={{ marginTop: 8 }}>
                    {[...state.diets.map((d) => (state.preferDiets.includes(d) ? `${d} · prefer` : d)), ...state.customDiets, ...[...state.allergies, ...state.customAllergies].map((a) => `no ${a}`)].map((t) => (
                      <li key={t} className="pref-chip">{t[0].toUpperCase() + t.slice(1)}</li>
                    ))}
                  </ul>}
            </div>
            <button className="btn slim" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit'}</button>
          </div>
          {editing && <PersonFields />}
        </section>

        {/* @hcai MM-03 The app's picture of the member is on screen as chips, and each chip can be removed */}
        <section className="card stack" aria-labelledby="taste-h" data-tour="taste">
          <div className="row between">
            <h2 className="h2" id="taste-h">What the app thinks {actor.id === 'me' ? 'you like' : `${actor.name} likes`}</h2>
          </div>
          <div className="conf"><ConfidenceDots level={conf.level} />{conf.label} · {swipes(actor.swipes.length)}</div>
          {taste.length === 0 && <p className="small muted">Nothing yet. Swipe a few places and come back.</p>}
          {likes.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <p className="small strong">Likes</p>
              <div className="chips">
                {likes.map((t) => (
                  <button key={t.feature} className="chip" onClick={() => forget(t.feature)} aria-label={`Forget: ${featureLabel(t.feature)}`}>
                    {featureLabel(t.feature)} <XIcon size={16} />
                  </button>
                ))}
              </div>
            </div>
          )}
          {skips.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <p className="small strong">Tends to skip</p>
              <div className="chips">
                {skips.map((t) => (
                  <button key={t.feature} className="chip" onClick={() => forget(t.feature)} aria-label={`Forget: ${featureLabel(t.feature)}`}>
                    {featureLabel(t.feature)} <XIcon size={16} />
                  </button>
                ))}
              </div>
            </div>
          )}
          {taste.length > 0 && <p className="small muted">Wrong? Tap a chip and the app forgets it.</p>}
          {/* Every visit the member told Charles about is listed next to the taste it shaped, with one tap to forget it; the taste is then worked out again without it */}
          {been.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <p className="small strong">Places you told Charles about</p>
              <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 6 }}>
                {been.map(({ v, r }) => (
                  <li key={v.restaurantId} className="row" style={{ gap: 8 }}>
                    <span className="grow small"><span className="strong">{r.displayName}</span> · {visitLine(v)}{v.rating === 'fine' ? ', nothing learned' : ''}</span>
                    <button className="link" aria-label={`Forget your visit to ${r.displayName}`}
                      onClick={() => set((s) => { const next = { ...s.visits }; delete next[v.restaurantId]; return { visits: next } })}>Forget</button>
                  </li>
                ))}
              </ul>
              <p className="small muted">A visit counts {VISIT_STRENGTH} times as much as a swipe. Only you see these.</p>
            </div>
          )}
          {(state.muted[actor.id]?.length ?? 0) > 0 && (
            <button className="link" style={{ alignSelf: 'flex-start' }}
              onClick={() => set((s) => ({ muted: { ...s.muted, [actor.id]: [] } }))}>
              Bring back {state.muted[actor.id].length} forgotten
            </button>
          )}
        </section>


        {/* trips come and go, the person stays: one active trip, earlier ones listed with where and when only */}
        <section className="stack" aria-labelledby="trips-h">
          <h2 className="h2" id="trips-h">Your trips</h2>
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
            <li className="card row">
              <div className="grow">
                <p className="strong">Barcelona · {hotel.label}</p>
                <p className="small muted">{[tripDates(state.trip.from, state.trip.to), `${members.length} people`].filter(Boolean).join(' · ')}</p>
              </div>
              <span className="trip-tag now">Current</span>
            </li>
            {state.pastTrips.map((t, i) => (
              <li key={`${t.code}-${i}`} className="card row past-trip">
                <div className="grow">
                  <p className="strong">Barcelona · {resolveStay(t.stay).label}</p>
                  <p className="small muted">{tripDates(t.from, t.to) || `Trip ${t.code}`}</p>
                </div>
                <span className="trip-tag">Past</span>
              </li>
            ))}
          </ul>
          {newTrip ? (
            <div className="card stack">
              <p>Start a new trip? Your profile stays: name, avatar, diet and allergies. This trip moves to your past trips, and the new one starts with fresh swipes and wishes.</p>
              <div className="row">
                <button className="btn" onClick={() => setNewTrip(false)}>Cancel</button>
                <button className="btn primary" onClick={() => set(startNewTrip)}>Start new trip</button>
              </div>
            </div>
          ) : (
            <button className="btn" onClick={() => setNewTrip(true)}>Start a new trip</button>
          )}
        </section>

        <section className="stack" aria-label="Settings">
          <h2 className="h2">Settings</h2>
          {/* @hcai FAIR-13 "Popular with" uses taste groups, not age or gender, and stays off until a member turns it on */}
          <div className="toggle-row">
            <div className="grow">
              <p className="strong">Show who tends to like each place</p>
              <p className="small muted">Taste groups such as “seafood fans”. Sample data.</p>
            </div>
            <Switch checked={state.showPopularWith} onChange={(v) => set({ showPopularWith: v })} label="Show who tends to like each place" />
          </div>
          {/* @hcai FAIR-17 Showing my reasons to the group by name is my choice, off by default, and can be switched back any time */}
          <div className="toggle-row">
            <div className="grow">
              <p className="strong">Show my reasons to the group</p>
              <p className="small muted">On: they show next to your name. Off: they are only counted.</p>
            </div>
            <Switch checked={actor.sharesReasons} onChange={(v) => set((s) => ({ share: { ...s.share, [actor.id]: v } }))} label="Show my reasons to the group" />
          </div>
          <div className="toggle-row" data-tour="again">
            <div className="grow">
              <p className="strong">Show me around again</p>
              <p className="small muted">Charles points out each tab's main controls once more.</p>
            </div>
            <button type="button" className="btn slim" onClick={() => set({ tourSeen: [], seenRestaurantsTip: false })}>Start</button>
          </div>
        </section>

        <section className="stack" aria-label="Your data">
          <h2 className="h2">Your data</h2>
          {confirm === null && (
            <>
              <button className="btn" onClick={() => setConfirm('erase')}>Reset what the app learned</button>
              <button className="btn danger" onClick={() => setConfirm('delete')}>Delete my profile</button>
            </>
          )}
          {confirm === 'erase' && (
            <div className="card stack">
              <p>This removes {actor.id === 'me' ? 'your' : `${actor.name}'s`} swipes and what you said about visits from this phone. The ranking goes back to trip preferences only.</p>
              <div className="row">
                <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
                <button className="btn primary" onClick={() => { set((s) => eraseLearning(s, actor.id)); setConfirm(null) }}>Reset</button>
              </div>
            </div>
          )}
          {confirm === 'delete' && (
            <div className="card stack">
              <p>This deletes your name, diet, allergies, trips and swipes from this phone. It cannot be undone.</p>
              <div className="row">
                <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
                <button className="btn primary" onClick={() => set(deleteProfile())}>Delete</button>
              </div>
            </div>
          )}
        </section>

        {/* not a real setting: it only exists to show the prototype, so it sits apart at the end */}
        <section className="stack" aria-labelledby="demo-h">
          <h2 className="h2" id="demo-h">Demo tools</h2>
          <div className="field">
            <span className="label" id="act-label">Use the app as</span>
            <div className="chips" role="group" aria-labelledby="act-label">
              {members.map((m) => (
                <button key={m.id} className="chip" aria-pressed={state.actingAs === m.id} onClick={() => set({ actingAs: m.id })}>
                  {m.id === 'me' ? 'Me' : m.name}
                </button>
              ))}
            </div>
            <p className="small muted">The other members are simulated. Switch to swipe or pin as one of them.</p>
          </div>
        </section>
      </div>
    </div>
  )
}
