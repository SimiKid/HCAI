import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { motion } from 'framer-motion'
import type { Here, LatLng, Place, Restaurant } from '../types'
import { distanceKm } from '../model/features'
import { DEFAULT_WALK, MAX_WALK, MIN_WALK, nearHere, radiusKm } from '../model/here'
import { PinIcon, XIcon } from './Icons'

/** A name for a dropped pin: the neighbourhood of the nearest place in the data, so it reads like a map app. */
export function pinLabel(p: LatLng, restaurants: Restaurant[]): string {
  let best: Restaurant | null = null
  for (const r of restaurants) if (!best || distanceKm(p, r.location) < distanceKm(p, best.location)) best = r
  return best ? `Pin in ${best.neighbourhood}` : 'Your pin'
}

/** The one-line chip on Restaurants: where walking times start right now, and the radius. A tap opens the picker. */
export function HereChip({ here, stay, onOpen, onReset }: { here: Here | null; stay: Place; onOpen: () => void; onReset: () => void }) {
  return (
    <div className={here ? 'here-bar on' : 'here-bar'}>
      <PinIcon size={18} />
      <span className="grow here-where">
        <span className="here-text">{here ? here.label : stay.label}</span>
        <span className="here-sub">{here ? `Your pin · ${here.walkMin} min walk` : 'Your stay'}</span>
      </span>
      {here && (
        <button type="button" className="here-reset" onClick={onReset} aria-label={`Remove your pin, back to your stay ${stay.label}`}>
          <XIcon size={16} />
        </button>
      )}
      <button type="button" className="btn slim here-change" onClick={onOpen} aria-haspopup="dialog">Change location</button>
    </div>
  )
}

// within this many screen pixels of the stay, the map pulls the pin onto it
const SNAP_PX = 36
// the map only offers Barcelona, the one city in the prototype
const CITY_BOUNDS = L.latLngBounds([41.32, 2.05], [41.47, 2.25])
const round = (n: number) => Math.round(n * 1e5) / 1e5

/**
 * A map with a pin fixed in its centre. You move the map under the pin with a finger and zoom with a pinch,
 * like choosing a pickup point. Near the stay the map snaps onto it. Reports where the pin rests once the map stops:
 * a point, or null when it sits on the stay.
 */
function PanPinMap({ stay, start, walkMin, onSettle }: {
  stay: Place
  start: LatLng
  walkMin: number | null
  onSettle: (p: LatLng | null) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const circle = useRef<L.Circle | null>(null)
  const settle = useRef(onSettle)
  settle.current = onSettle
  const [lifted, setLifted] = useState(false)
  const prevWalk = useRef<number | null>(walkMin)

  useEffect(() => {
    if (!el.current) return
    // zooming keeps the centre still, so a pinch never moves the pin
    const m = L.map(el.current, {
      zoomControl: false, attributionControl: true, maxBounds: CITY_BOUNDS, maxBoundsViscosity: 1, minZoom: 12,
      touchZoom: 'center', scrollWheelZoom: 'center', doubleClickZoom: 'center',
    }).setView([start.latitude, start.longitude], 14)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m)
    L.marker([stay.latitude, stay.longitude], {
      icon: L.divIcon({ className: '', html: '<div class="map-pin hotel">H</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
      interactive: false, keyboard: false,
    }).addTo(m)
    circle.current = L.circle(m.getCenter(), { radius: 0, className: 'here-circle', interactive: false }).addTo(m)
    // only a drag by hand can snap onto the stay; zooming (pinch or slider) keeps the centre and never snaps
    let dragged = false
    m.on('dragstart', () => { dragged = true })
    m.on('movestart', () => setLifted(true))
    // the circle stays glued to the pin while the map moves
    m.on('move', () => circle.current?.setLatLng(m.getCenter()))
    m.on('moveend', () => {
      setLifted(false)
      const hotel = m.latLngToContainerPoint([stay.latitude, stay.longitude])
      const gap = hotel.distanceTo(m.latLngToContainerPoint(m.getCenter()))
      const byHand = dragged
      dragged = false
      if (byHand && gap >= 0.5 && gap < SNAP_PX) {
        // magnetic: close to the stay, the map slides the rest of the way and gives a small tick
        navigator.vibrate?.(8)
        m.panTo([stay.latitude, stay.longitude], { animate: true, duration: 0.2 })
        return
      }
      const c = m.getCenter()
      settle.current(gap < 0.5 ? null : { latitude: round(c.lat), longitude: round(c.lng) })
    })
    map.current = m
    const t = setTimeout(() => m.invalidateSize(), 60)
    return () => { clearTimeout(t); m.remove(); map.current = null; circle.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the circle shows the walking radius around a pin; on the stay there is none
  useEffect(() => {
    const c = circle.current
    const m = map.current
    c?.setRadius(walkMin ? radiusKm(walkMin) * 1000 : 0)
    // only the slider zooms (so the whole circle shows); dropping the first pin never moves the map under your finger.
    // Zooming keeps the centre, so the pin stays where it is.
    const fromSlider = prevWalk.current !== null && walkMin !== null && prevWalk.current !== walkMin
    prevWalk.current = walkMin
    if (c && m && fromSlider) m.setZoom(Math.min(m.getBoundsZoom(c.getBounds().pad(0.08)), 16), { animate: true })
  }, [walkMin])

  // "Reset" from outside: glide back to the stay
  useEffect(() => {
    if (walkMin === null && map.current) {
      const c = map.current.getCenter()
      if (c.lat !== stay.latitude || c.lng !== stay.longitude) map.current.panTo([stay.latitude, stay.longitude], { animate: true })
    }
  }, [walkMin, stay.latitude, stay.longitude])

  return (
    <div className="panpin">
      <div className="panpin-map" ref={el} role="application" aria-label="Map of Barcelona. Move the map to put the pin where you are." />
      <div className={lifted ? 'panpin-pin lifted' : 'panpin-pin'} aria-hidden="true">
        <svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 43s14-14.6 14-25.5A14 14 0 0 0 3 17.5C3 28.4 17 43 17 43Z" fill="#0a84ff" stroke="#fff" strokeWidth="2.5" /><circle cx="17" cy="17.5" r="5" fill="#fff" /></svg>
        <i className="panpin-shadow" />
      </div>
    </div>
  )
}

// @hcai HCAI-02 A pin moves where walking times start, on this phone only: swipes stay valid, the ranking just measures "near" from where you are now, and the stay is one tap away
/** Move the map under a fixed pin and set how far you want to walk. Only changes this phone's view, never the group's stay. */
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
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const walkMin = here?.walkMin ?? DEFAULT_WALK
  const inside = here ? nearHere(places, here).length : places.length
  return (
    <>
      <motion.div className="backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="sheet" role="dialog" aria-modal="true" aria-labelledby="here-h"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
        <div className="sheet-top" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="h2" id="here-h">Change location</h2>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>
        <div className="stack" style={{ gap: 14 }}>
          <PanPinMap stay={stay} start={here ?? stay} walkMin={here ? walkMin : null}
            onSettle={(p) => (p ? onChange({ ...p, label: pinLabel(p, restaurants), walkMin }) : onReset())} />
          <p className="small strong" role="status" style={{ marginTop: -4 }}>{here ? here.label : `At ${stay.label}, your stay`}</p>
          <div className="stack" style={{ gap: 6 }}>
            <div className="row between">
              <label className="label" htmlFor="walk">Within {walkMin} min walk</label>
              <span className="small muted">{inside} {inside === 1 ? 'place' : 'places'}</span>
            </div>
            <input id="walk" className="range" type="range" min={MIN_WALK} max={MAX_WALK} step={5} value={walkMin} disabled={!here}
              onChange={(e) => here && onChange({ ...here, walkMin: Number(e.target.value) })} />
            {!here && <p className="tiny muted">At your stay every place shows. Move the map to set a pin and a radius.</p>}
          </div>
          <div className="row">
            <button className="btn" disabled={!here} onClick={onReset}>Reset to hotel</button>
            <button className="btn primary" onClick={onClose}>Done</button>
          </div>
        </div>
      </motion.div>
    </>
  )
}
