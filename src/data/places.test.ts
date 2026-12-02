import { describe, expect, it } from 'vitest'
import { restaurantSource } from './source'
import { core, findPlaces, knownPlaces, stayLabel } from './places'

const places = knownPlaces(await restaurantSource.list())

describe('typed addresses', () => {
  it('knows every neighbourhood and street of the data set', () => {
    expect(places.filter((p) => p.kind === 'area').length).toBeGreaterThan(50)
    expect(places.filter((p) => p.kind === 'street').length).toBeGreaterThan(100)
  })
  it('drops street words, accents and house numbers', () => {
    expect(core('Carrer de Blai 12')).toBe('blai')
    expect(core('Gràcia')).toBe('gracia')
  })
  it('finds a neighbourhood without accents', () => {
    expect(findPlaces('gracia', places)[0]).toMatchObject({ kind: 'area', name: 'Gràcia' })
  })
  it('finds a street from a full address', () => {
    const [first] = findPlaces('Carrer de Mandri 30', places)
    expect(first).toMatchObject({ kind: 'street', name: 'Carrer de Mandri' })
    expect(stayLabel('carrer de mandri 30', first)).toBe('Carrer de Mandri 30')
    expect(stayLabel('mandri', first)).toBe('Carrer de Mandri')
  })
  it('lists a street once, whatever the data calls it', () => {
    expect(findPlaces('blai', places).filter((p) => p.kind === 'street')).toHaveLength(1)
  })
  it('finds nothing for an unknown text or one letter', () => {
    expect(findPlaces('zzqx', places)).toEqual([])
    expect(findPlaces('a', places)).toEqual([])
  })
  it('puts every place inside Barcelona', () => {
    for (const p of places) {
      expect(p.latitude).toBeGreaterThan(41.32); expect(p.latitude).toBeLessThan(41.47)
      expect(p.longitude).toBeGreaterThan(2.05); expect(p.longitude).toBeLessThan(2.25)
    }
  })
})
