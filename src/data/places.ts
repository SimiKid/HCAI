import type { LatLng, Restaurant } from '../types'

/** A street or a neighbourhood the app can find by name, with a point to measure from. */
export interface KnownPlace extends LatLng {
  kind: 'street' | 'area'
  name: string
  /** For a street: the neighbourhood most of it lies in. */
  within?: string
}

/** Lower case, no accents, no punctuation: "Gràcia" and "gracia" are the same word. */
export const plain = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`.,·-]/g, ' ').replace(/\s+/g, ' ').trim()

// words that start most street names and say nothing about which street it is
const FILLER = new Set(['carrer', 'calle', 'c', 'avinguda', 'avenida', 'av', 'placa', 'plaza', 'placeta', 'passeig', 'paseo', 'passatge', 'rambla', 'ronda', 'via', 'gran', 'travessera', 'de', 'del', 'dels', 'd', 'la', 'les', 'el', 'els', 'l', 'en', 'n', 'i', 'barcelona'])
/** The part of a name that tells places apart: "Carrer de Blai 12" becomes "blai". */
export const core = (s: string) => {
  const words = plain(s).split(' ').filter((w) => w && !/^\d+[a-z]?$/.test(w))
  const kept = words.filter((w) => !FILLER.has(w))
  return (kept.length ? kept : words).join(' ')
}

const round = (n: number) => Math.round(n * 1e5) / 1e5
const middle = (ps: LatLng[]): LatLng => ({
  latitude: round(ps.reduce((a, p) => a + p.latitude, 0) / ps.length),
  longitude: round(ps.reduce((a, p) => a + p.longitude, 0) / ps.length),
})

// @hcai MM-07 A typed address is looked up on the phone, in the streets and neighbourhoods of the fixed data set: nothing typed is sent to a geocoding service, and the pin on the map shows exactly which point is used
/**
 * Every street and neighbourhood that the fixed data set knows, each with the middle of its places.
 * This is what a typed address is matched against: the prototype has no geocoder and sends nothing out.
 */
export function knownPlaces(restaurants: Restaurant[]): KnownPlace[] {
  const areas = new Map<string, LatLng[]>()
  const streets = new Map<string, { name: string; at: LatLng[]; areas: string[] }>()
  for (const r of restaurants) {
    areas.set(r.neighbourhood, [...(areas.get(r.neighbourhood) ?? []), r.location])
    const street = r.formattedAddress.split(',')[0].trim()
    if (!street) continue
    // "Blai" and "Carrer de Blai" are one street: it keeps the fuller name
    const key = core(street)
    const s = streets.get(key) ?? { name: street, at: [], areas: [] }
    if (street.length > s.name.length) s.name = street
    s.at.push(r.location)
    s.areas.push(r.neighbourhood)
    streets.set(key, s)
  }
  const most = (list: string[]) => [...new Set(list)].sort((a, b) => list.filter((x) => x === b).length - list.filter((x) => x === a).length)[0]
  return [
    ...[...areas].map(([name, at]): KnownPlace => ({ kind: 'area', name, ...middle(at) })),
    ...[...streets.values()].map((s): KnownPlace => ({ kind: 'street', name: s.name[0].toUpperCase() + s.name.slice(1), within: most(s.areas), ...middle(s.at) })),
  ]
}

/** The places a typed text could mean, best first: neighbourhoods before streets, a name that starts with the text before one that only contains it. */
export function findPlaces(text: string, places: KnownPlace[], max = 5): KnownPlace[] {
  const q = core(text)
  if (q.length < 2) return []
  const score = (p: KnownPlace) => {
    const c = core(p.name)
    if (c === q) return 0
    if (c.startsWith(q)) return 1
    // "Carrer de Blai 12, 2n" still means Carrer de Blai
    if (q.startsWith(c + ' ') || c.includes(q) || (c.length >= 4 && q.includes(c))) return 2
    return -1
  }
  return places
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || (a.p.kind === b.p.kind ? a.p.name.localeCompare(b.p.name) : a.p.kind === 'area' ? -1 : 1))
    .slice(0, max)
    .map((x) => x.p)
}

/** What to call the stay after a pick: the place's own name, with the house number when one was typed for that street. */
export function stayLabel(text: string, place: KnownPlace): string {
  const number = plain(text).split(' ').find((w) => /^\d+[a-z]?$/.test(w))
  return place.kind === 'street' && number && core(text) === core(place.name) ? `${place.name} ${number}` : place.name
}
