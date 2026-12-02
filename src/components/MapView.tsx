import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type { LatLng, Restaurant } from '../types'
import { LEAD_LABEL, type Lead } from '../model/booking'

const MAX_PINS = 15

/** Places on the map. Ranked lists get numbered pins for their top places, Browse gets plain pins for every place. */
export function MapView({ ranked, hotel, onOpen, numbered = true }: {
  ranked: { restaurant: Restaurant; lead: Lead }[]
  hotel: LatLng & { label: string }
  onOpen: (id: string) => void
  numbered?: boolean
}) {
  const max = numbered ? MAX_PINS : ranked.length
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const open = useRef(onOpen)
  open.current = onOpen

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { zoomControl: false, attributionControl: true })
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => { m.remove(); map.current = null }
  }, [])

  useEffect(() => {
    const m = map.current
    const g = layer.current
    if (!m || !g) return
    g.clearLayers()
    const points: L.LatLngExpression[] = [[hotel.latitude, hotel.longitude]]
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
      m.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 16 })
    }, 60)
    return () => clearTimeout(t)
  }, [ranked, hotel, numbered, max])

  return <div className="map" ref={el} role="application" aria-label={numbered ? `Map of the top ${Math.min(MAX_PINS, ranked.length)} places` : `Map of ${ranked.length} places`} />
}
