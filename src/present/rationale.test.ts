import { describe, expect, it } from 'vitest'
import { SCREEN_IDS } from './beacon'
import { FINDINGS, PRINCIPLES, PRINCIPLE_NUMBER, SCREENS } from './rationale'

describe('presentation rationale', () => {
  it('covers every screen once', () => {
    expect(SCREENS.map((s) => s.id).sort()).toEqual([...SCREEN_IDS].sort())
  })

  it('has two or three principles per screen, each defined and numbered', () => {
    for (const s of SCREENS) {
      expect(s.principles.length).toBeGreaterThanOrEqual(2)
      expect(s.principles.length).toBeLessThanOrEqual(3)
      for (const p of s.principles) {
        expect(PRINCIPLES[p.id]?.id).toBe(p.id)
        expect(PRINCIPLE_NUMBER[p.id]).toBeGreaterThan(0)
      }
      for (const k of s.interviews ?? []) expect(FINDINGS[k]).toBeDefined()
    }
  })

  it('numbers principles P1 to Pn without gaps', () => {
    const n = Object.values(PRINCIPLE_NUMBER).sort((a, b) => a - b)
    expect(n).toEqual(n.map((_, i) => i + 1))
  })
})
