import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type { LatLng, Place, Restaurant } from '../types'
import { HOTEL_AREAS } from '../data/source'
import { distanceKm } from '../model/features'
import { StayMap } from '../screens/JoinTrip'
import { ChevronIcon, PinIcon, XIcon } from './Icons'

/** A name for a dropped pin: the neighbourhood of the nearest place in the data, so it reads like a map app. */
export function pinLabel(p: LatLng, restaurants: Restaurant[]): string {
  let best: Restaurant | null = null
  for (const r of restaurants) if (!best || distanceKm(p, r.location) < distanceKm(p, best.location)) best = r
  return best ? `Pin in ${best.neighbourhood}` : 'Your pin'
}

/** The one-line chip on Restaurants: where walking times start right now. A tap opens the picker. */
export function HereChip({ here, stay, onOpen, onReset }: { here: Place | null; stay: Place; onOpen: () => void; onReset: () => void }) {
  return (
    <div className="here-row">
      <button type="button" className={here ? 'here-chip on' : 'here-chip'} onClick={onOpen} aria-haspopup="dialog">
        <PinIcon size={16} />
        <span className="here-text">{here ? here.label : `Near ${stay.label}`}</span>
        <span className="here-sub">{here ? 'Your pin' : 'Your stay'}</span>
        <ChevronIcon size={14} style={{ transform: 'rotate(90deg)' }} />
      </button>
      {here && (
        <button type="button" className="here-reset" onClick={onReset} aria-label={`Back to your stay, ${stay.label}`}>
          <XIcon size={16} />
        </button>
      )}
    </div>
  )
}

// @hcai HCAI-02 A pin moves where walking times start, on this phone only: swipes stay valid, the ranking just measures "near" from where you are now, and the stay is one tap away
/** Drop a pin on the map or pick an area. Only changes this phone's view, never the group's stay. */
export function HereSheet({ here, stay, restaurants, onPick, onReset, onClose }: {
  here: Place | null
  stay: Place
  restaurants: Restaurant[]
  onPick: (p: Place) => void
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
  const point = here ?? stay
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
          <p className="small muted">Tap the map to drop a pin. Walking times and the list start from there. Only on your phone, the group's stay stays the same.</p>
          <StayMap point={point} marker={here ? 'here' : 'stay'} label="Map of Barcelona. Tap where you are."
            onPick={(p) => onPick({ ...p, label: pinLabel(p, restaurants) })} />
          <div className="stack" style={{ gap: 6 }}>
            <p className="label">Or pick an area</p>
            <div className="chips">
              {HOTEL_AREAS.map((a) => (
                <button key={a.id} type="button" className="chip"
                  aria-pressed={!!here && here.latitude === a.latitude && here.longitude === a.longitude}
                  onClick={() => onPick({ label: a.label, latitude: a.latitude, longitude: a.longitude })}>{a.label}</button>
              ))}
            </div>
          </div>
          <div className="row">
            <button className="btn" disabled={!here} onClick={() => { onReset(); onClose() }}>Back to stay</button>
            <button className="btn primary" onClick={onClose}>Done</button>
          </div>
        </div>
      </motion.div>
    </>
  )
}
