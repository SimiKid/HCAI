import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type { Here, LatLng, Place, Restaurant } from '../types'
import { distanceKm } from '../model/features'
import { DEFAULT_WALK, MAX_WALK, MIN_WALK, nearHere, radiusKm } from '../model/here'
import { StayMap } from '../screens/JoinTrip'
import { ChevronIcon, PinIcon, XIcon } from './Icons'

/** A name for a dropped pin: the neighbourhood of the nearest place in the data, so it reads like a map app. */
export function pinLabel(p: LatLng, restaurants: Restaurant[]): string {
  let best: Restaurant | null = null
  for (const r of restaurants) if (!best || distanceKm(p, r.location) < distanceKm(p, best.location)) best = r
  return best ? `Pin in ${best.neighbourhood}` : 'Your pin'
}

/** The one-line chip on Restaurants: where walking times start right now, and the radius. A tap opens the picker. */
export function HereChip({ here, stay, onOpen, onReset }: { here: Here | null; stay: Place; onOpen: () => void; onReset: () => void }) {
  return (
    <div className="here-row">
      <button type="button" className={here ? 'here-chip on' : 'here-chip'} onClick={onOpen} aria-haspopup="dialog">
        <PinIcon size={16} />
        <span className="here-text">{here ? here.label : `Near ${stay.label}`}</span>
        <span className="here-sub">{here ? `${here.walkMin} min walk` : 'Your stay · drop a pin'}</span>
        <ChevronIcon size={14} style={{ transform: 'rotate(90deg)' }} />
      </button>
      {here && (
        <button type="button" className="here-reset" onClick={onReset} aria-label={`Remove your pin, back to your stay ${stay.label}`}>
          <XIcon size={16} />
        </button>
      )}
    </div>
  )
}

// @hcai HCAI-02 A pin moves where walking times start, on this phone only: swipes stay valid, the ranking just measures "near" from where you are now, and the stay is one tap away
/** Drop a pin and set how far you want to walk. Only changes this phone's view, never the group's stay. */
export function HereSheet({ here, stay, restaurants, places, onChange, onReset, onClose }: {
  here: Here | null
  stay: Place
  restaurants: Restaurant[]
  /** The places the whole group can eat at: what the count under the slider counts. */
  places: Restaurant[]
  onChange: (h: Here) => void
  onReset: () => void
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const walkMin = here?.walkMin ?? DEFAULT_WALK
  const inside = here ? nearHere(places, here).length : null
  return (
    <>
      <motion.div className="backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="sheet" role="dialog" aria-modal="true" aria-labelledby="here-h"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
        <div className="sheet-top" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="h2" id="here-h">Where are you?</h2>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>
        <div className="stack" style={{ gap: 14 }}>
          <p className="small muted">{here ? 'Tap the map to move your pin.' : 'Tap the map to drop a pin.'} Only places inside the circle show. Just on your phone, the group's stay stays the same.</p>
          <StayMap point={here ?? stay} marker={here ? 'here' : 'stay'} label="Map of Barcelona. Tap where you are."
            radiusKm={here ? radiusKm(walkMin) : undefined}
            onPick={(p) => onChange({ ...p, label: pinLabel(p, restaurants), walkMin })} />
          <div className="stack" style={{ gap: 6 }}>
            <div className="row between">
              <label className="label" htmlFor="walk">Within {walkMin} min walk</label>
              {inside !== null && <span className="small muted" role="status">{inside} {inside === 1 ? 'place' : 'places'}</span>}
            </div>
            <input id="walk" className="range" type="range" min={MIN_WALK} max={MAX_WALK} step={5} value={walkMin} disabled={!here}
              onChange={(e) => here && onChange({ ...here, walkMin: Number(e.target.value) })} />
            {!here && <p className="tiny muted">Drop a pin first, then pick how far you want to walk.</p>}
          </div>
          <div className="row">
            <button className="btn" disabled={!here} onClick={() => { onReset(); onClose() }}>Remove pin</button>
            <button className="btn primary" onClick={onClose}>Done</button>
          </div>
        </div>
      </motion.div>
    </>
  )
}
