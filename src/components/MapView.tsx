import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type { Here, LatLng, Restaurant } from '../types'
import { radiusKm } from '../model/here'
import { LEAD_LABEL, type Lead } from '../model/booking'

const MAX_PINS = 15
const DROP_PIN = '<svg width="28" height="36" viewBox="0 0 34 44"><path d="M17 43s14-14.6 14-25.5A14 14 0 0 0 3 17.5C3 28.4 17 43 17 43Z" fill="#0a84ff" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17.5" r="5" fill="#fff"/></svg>'

/** Places on the map. Ranked lists get numbered pins for their top places, Browse gets plain pins for every place. */
export function MapView({ ranked, hotel, onOpen, numbered = true, here, onDropPin }: {
  ranked: { restaurant: Restaurant; lead: Lead }[]
  hotel: LatLng & { label: string }
  onOpen: (id: string) => void
  /** Where you dropped a pin, drawn as a location dot next to the stay. */
  here?: Here | null
  /** Press and hold the map (or right-click) to drop a pin there. */
  onDropPin?: (p: LatLng) => void
  numbered?: boolean
}) {
  const max = numbered ? MAX_PINS : ranked.length
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const open = useRef(onOpen)
  open.current = onOpen
  const drop = useRef(onDropPin)
  drop.current = onDropPin

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { zoomControl: false, attributionControl: true })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    // Leaflet fires contextmenu on a long press on touch screens and on a right-click with a mouse
    m.on('contextmenu', (e: L.LeafletMouseEvent) => {
      drop.current?.({ latitude: Math.round(e.latlng.lat * 1e5) / 1e5, longitude: Math.round(e.latlng.lng * 1e5) / 1e5 })
    })
    return () => { m.remove(); map.current = null }
  }, [])

  useEffect(() => {
    const m = map.current
    const g = layer.current
    if (!m || !g) return
    g.clearLayers()
    const points: L.LatLngExpression[] = [[hotel.latitude, hotel.longitude]]
    if (here && here.walkMin !== null) {
      // the circle you drew: places outside it are not listed
      L.circle([here.latitude, here.longitude], { radius: radiusKm(here.walkMin) * 1000, className: 'here-circle', interactive: false }).addTo(g)
      // bounds from the centre and radius, which works before the map has a view
      const b = L.latLng(here.latitude, here.longitude).toBounds(radiusKm(here.walkMin) * 2000)
      points.push(b.getNorthWest(), b.getSouthEast())
    }
    // a dropped pin gets the blue dot; a radius around the stay needs none, the H is already there
    if (here && !here.atStay) {
      points.push([here.latitude, here.longitude])
      L.marker([here.latitude, here.longitude], {
        // a dropped pin, the same blue pin as in pin mode, its tip on the spot (not a GPS dot: it is a place you chose)
        icon: L.divIcon({ className: 'drop-pin', html: DROP_PIN, iconSize: [28, 36], iconAnchor: [14, 36] }),
        title: `Your pin: ${here.label}`, keyboard: false, zIndexOffset: 2000,
      }).addTo(g)
    }
    L.marker([hotel.latitude, hotel.longitude], {
      icon: L.divIcon({ className: '', html: '<div class="map-pin hotel">H</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
      title: `Your stay: ${hotel.label}`,
      keyboard: false,
    }).addTo(g)
    // lowest rank first so number 1 ends up on top
    ranked.slice(0, max).map((item, i) => ({ item, i })).reverse().forEach(({ item, i }) => {
      const r = item.restaurant
      const pos: L.LatLngExpression = [r.location.latitude, r.location.longitude]
      points.push(pos)
      L.marker(pos, {
        icon: numbered
          ? L.divIcon({ className: '', html: `<div class="map-pin${i === 0 ? ' top' : ''}">${i + 1}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] })
          : L.divIcon({ className: '', html: '<div class="map-pin dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        title: numbered ? `${i + 1}. ${r.displayName}, ${LEAD_LABEL[item.lead]}` : `${r.displayName}, ${LEAD_LABEL[item.lead]}`,
        alt: numbered ? `${i + 1}. ${r.displayName}` : r.displayName,
        zIndexOffset: (max - i) * 10,
      }).on('click', () => open.current(r.id)).addTo(g)
    })
    // wait one frame so the container has its final size before fitting
    const t = setTimeout(() => {
      m.invalidateSize()
      m.fitBounds(L.latLngBounds(points), { paddingTopLeft: [20, 60], paddingBottomRight: [20, 24], maxZoom: 16 })
    }, 60)
    return () => clearTimeout(t)
  }, [ranked, hotel, here, numbered, max])

  return <div className="map" ref={el} role="application" aria-label={numbered ? `Map of the top ${Math.min(MAX_PINS, ranked.length)} places` : `Map of ${ranked.length} places`} />
}
