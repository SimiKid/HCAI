import { useEffect, useRef, useState, type ReactNode } from 'react'
import L from 'leaflet'

import type { Here, LatLng, Place, Restaurant } from '../types'
import { distanceKm } from '../model/features'
import { ANY_STOP, DEFAULT_WALK, MAX_WALK, MIN_WALK, radiusKm } from '../model/here'
import { WalkIcon } from './Icons'

/** A name for a dropped pin: the neighbourhood of the nearest place in the data, so it reads like a map app. */
export function pinLabel(p: LatLng, restaurants: Restaurant[]): string {
  let best: Restaurant | null = null
  for (const r of restaurants) if (!best || distanceKm(p, r.location) < distanceKm(p, best.location)) best = r
  return best ? `Pin in ${best.neighbourhood}` : 'Your pin'
}

// within this many screen pixels (and at most this far on the ground) of the stay, the map pulls the pin onto it
const SNAP_PX = 36
const SNAP_KM = 0.15
// the map only offers Barcelona, the one city in the prototype
const CITY_BOUNDS = L.latLngBounds([41.32, 2.05], [41.47, 2.25])
const round = (n: number) => Math.round(n * 1e5) / 1e5

/**
 * A map with a pin fixed in its centre. You move the map under the pin with a finger and zoom with a pinch,
 * like choosing a pickup point. Near the stay the map snaps onto it. Reports where the pin rests once the map stops:
 * a point, or null when it sits on the stay.
 */
function PanPinMap({ stay, start, walkMin, atStay, fitTick, onSettle, overlay }: {
  stay: Place
  start: LatLng
  /** Radius of the circle in walking minutes, null for none. */
  walkMin: number | null
  /** True when the pin should sit on the stay; turning true glides the map back there. */
  atStay: boolean
  /** Changes when the slider moved: the map zooms so the whole circle shows. */
  fitTick: number
  onSettle: (p: LatLng | null) => void
  /** Buttons that float on the map. */
  overlay?: ReactNode
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const circle = useRef<L.Circle | null>(null)
  const settle = useRef(onSettle)
  settle.current = onSettle
  const [lifted, setLifted] = useState(false)

  useEffect(() => {
    if (!el.current) return
    // zooming keeps the centre still, so a pinch never moves the pin
    const m = L.map(el.current, {
      zoomControl: false, attributionControl: true, maxBounds: CITY_BOUNDS, maxBoundsViscosity: 1, minZoom: 12,
      touchZoom: 'center', scrollWheelZoom: 'center', doubleClickZoom: 'center',
    }).setView([start.latitude, start.longitude], 14)
    // open showing the whole circle, like the results map it replaces
    if (walkMin) m.fitBounds(L.latLng(start.latitude, start.longitude).toBounds(radiusKm(walkMin) * 2000), { padding: [8, 8], animate: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(m)
    L.marker([stay.latitude, stay.longitude], {
      icon: L.divIcon({ className: '', html: '<div class="map-pin hotel">H</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
      interactive: false, keyboard: false,
    }).addTo(m)
    circle.current = L.circle(m.getCenter(), { radius: 0, className: 'here-circle', interactive: false }).addTo(m)
    // Only a plain drag by hand can snap onto the stay. Any zoom in the same gesture (a pinch, the slider) rules it out,
    // because zooming out brings the stay close on screen without anyone moving the pin.
    let dragged = false
    let zoomed = false
    m.on('dragstart', () => { dragged = true; zoomed = false })
    m.on('zoomstart', () => { zoomed = true })
    m.on('movestart', () => setLifted(true))
    // the circle stays glued to the pin while the map moves
    m.on('move', () => circle.current?.setLatLng(m.getCenter()))
    m.on('moveend', () => {
      setLifted(false)
      const c = m.getCenter()
      const gap = m.latLngToContainerPoint([stay.latitude, stay.longitude]).distanceTo(m.latLngToContainerPoint(c))
      const near = distanceKm(stay, { latitude: c.lat, longitude: c.lng }) < SNAP_KM
      const snap = dragged && !zoomed && gap >= 0.5 && gap < SNAP_PX && near
      dragged = false
      zoomed = false
      if (snap) {
        // magnetic: close to the stay, the map slides the rest of the way and gives a small tick
        navigator.vibrate?.(8)
        m.panTo([stay.latitude, stay.longitude], { animate: true, duration: 0.2 })
        return
      }
      settle.current(gap < 0.5 ? null : { latitude: round(c.lat), longitude: round(c.lng) })
    })
    map.current = m
    const t = setTimeout(() => m.invalidateSize(), 60)
    return () => { clearTimeout(t); m.remove(); map.current = null; circle.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the circle shows the walking radius, around a pin or around the stay
  useEffect(() => {
    circle.current?.setRadius(walkMin ? radiusKm(walkMin) * 1000 : 0)
  }, [walkMin])

  // only the slider zooms, so the whole circle shows; dropping a pin never moves the map under your finger
  useEffect(() => {
    const c = circle.current
    const m = map.current
    if (fitTick && c && m && walkMin) m.setZoom(Math.min(m.getBoundsZoom(c.getBounds().pad(0.08)), 16), { animate: true })
  }, [fitTick]) // eslint-disable-line react-hooks/exhaustive-deps

  // "Reset to hotel" from outside: glide back to the stay
  useEffect(() => {
    const m = map.current
    if (!atStay || !m) return
    const c = m.getCenter()
    if (c.lat !== stay.latitude || c.lng !== stay.longitude) m.panTo([stay.latitude, stay.longitude], { animate: true })
  }, [atStay, stay.latitude, stay.longitude])

  return (
    <div className="panpin">
      <div className="panpin-map" ref={el} role="application" aria-label="Map of Barcelona. Move the map to put the pin where you are." />
      <div className={lifted ? 'panpin-pin lifted' : 'panpin-pin'} aria-hidden="true">
        <svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 43s14-14.6 14-25.5A14 14 0 0 0 3 17.5C3 28.4 17 43 17 43Z" fill="#0a84ff" stroke="#fff" strokeWidth="2.5" /><circle cx="17" cy="17.5" r="5" fill="#fff" /></svg>
        <i className="panpin-shadow" />
      </div>
      {overlay}
    </div>
  )
}

/** The default when nobody changed anything: the stay, with a 15 minute walking circle. */
export const defaultHere = (stay: Place): Here => ({ latitude: stay.latitude, longitude: stay.longitude, label: stay.label, walkMin: DEFAULT_WALK, atStay: true })

/**
 * How far you want to walk: a small pill on the map ("15 min") that opens a slider in place.
 * Always there, also outside pin mode. The slider's last stop is any distance.
 */
export function RadiusPicker({ walkMin, onChange }: { walkMin: number | null; onChange: (w: number | null) => void }) {
  const [open, setOpen] = useState(false)
  const label = walkMin === null ? 'Any distance' : `${walkMin} min`
  return (
    <>
      <button type="button" className={open ? 'map-btn on' : 'map-btn'} aria-expanded={open} aria-controls="radius-slider"
        aria-label={`Walking radius: ${walkMin === null ? 'any distance' : `${walkMin} minutes`}. ${open ? 'Close' : 'Change'}`} onClick={() => setOpen(!open)}>
        <WalkIcon size={16} />{label}
      </button>
      {open && (
        <div className="radius-panel" id="radius-slider">
          <input className="range" type="range" min={MIN_WALK} max={ANY_STOP} step={5} value={walkMin ?? ANY_STOP}
            aria-label="Walking radius" aria-valuetext={walkMin === null ? 'Any distance' : `${walkMin} minutes walk`}
            onChange={(e) => { const v = Number(e.target.value); onChange(v >= ANY_STOP ? null : v) }} />
          <div className="range-ends tiny" aria-hidden="true"><span>{MIN_WALK} min</span><span>{MAX_WALK} min</span><span>Any</span></div>
        </div>
      )}
    </>
  )
}

// @hcai HCAI-02 A pin moves where walking times start, on this phone only: swipes stay valid, the ranking just measures "near" from where you are now, and the stay is one tap away
/**
 * The results map in pin mode, in the same spot: move the map under a fixed pin and set how far you want to walk.
 * Confirm and Cancel float on the map, where Change location was. Only changes this phone's view, never the group's stay.
 */
export function HereEditor({ here, stay, restaurants, onChange, onReset, onConfirm, onCancel }: {
  here: Here
  stay: Place
  restaurants: Restaurant[]
  onChange: (h: Here) => void
  /** Back to the default: the stay with a 15 minute walk. */
  onReset: () => void
  onConfirm: () => void
  onCancel: () => void
}) {
  const [fitTick, setFitTick] = useState(0)
  const atStay = !!here.atStay
  const walkMin = here.walkMin
  const stayHere = (w: number | null): Here => ({ ...defaultHere(stay), walkMin: w })
  const setWalk = (w: number | null) => {
    if (w !== null) setFitTick((t) => t + 1)
    onChange({ ...here, walkMin: w })
  }
  return (
    <div className="stack here-editor" style={{ gap: 12 }}>
      <PanPinMap stay={stay} start={here} walkMin={walkMin} atStay={atStay} fitTick={fitTick}
        onSettle={(p) => {
          // on the stay the radius stays as it is; away from it the pin keeps the radius too
          if (!p) return onChange(stayHere(walkMin))
          onChange({ ...p, label: pinLabel(p, restaurants), walkMin })
        }}
        overlay={(
          <div className="map-top">
            <button type="button" className="map-btn" onClick={onCancel}>Cancel</button>
            <button type="button" className="map-btn primary" onClick={onConfirm}>Confirm</button>
            <RadiusPicker walkMin={walkMin} onChange={setWalk} />
          </div>
        )} />
      <p className="tiny muted" style={{ marginTop: -4 }}>Move the map under the pin. Near the H it snaps to your stay.</p>
      <button className="btn" disabled={atStay && walkMin === DEFAULT_WALK} onClick={onReset}>Reset to hotel</button>
    </div>
  )
}
