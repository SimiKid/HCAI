import { useState } from 'react'
import { motion } from 'framer-motion'
import { XIcon } from './Icons'
import type { Features, Member } from '../types'
import { useStore } from '../store'
import { moreSwipes } from '../data/members'
import { Avatar, swipes } from './Bits'

/** How many places a simulated friend swipes after a nudge. */
const NUDGE_SWIPES = 12

/** Nudging a simulated friend: they answer after a moment with more swipes. Shared by the progress row and the seat sheet. */
export function useNudge(features: Record<string, Features>) {
  const { set, restaurants } = useStore()
  const [status, setStatus] = useState('')
  const [nudged, setNudged] = useState<string[]>([])
  const nudge = (m: Member) => {
    setNudged((list) => [...list, m.id])
    setStatus(`Nudge sent to ${m.name}.`)
    setTimeout(() => {
      const seen = m.swipes.map((s) => s.restaurantId)
      const more = moreSwipes(m.id, restaurants, features, seen, NUDGE_SWIPES)
      set((s) => ({ swipes: { ...s.swipes, [m.id]: [...(s.swipes[m.id] ?? []), ...more] } }))
      setNudged((list) => list.filter((id) => id !== m.id))
      setStatus(`${m.name} swiped ${more.length} more places.`)
    }, 1400)
  }
  return { nudge, nudged, status }
}

// @hcai AMR-10 Someone with fewer than 8 swipes sits greyed at the table and is left out of the ranking until the app knows them; a tap says why and offers a nudge or "count them anyway"
/** What a tap on a greyed seat opens: why this person does not count yet, and what to do about it. */
export function WaitingSheet({ member, isYou, onNudge, nudged, onSwipeMore, onCountAnyway, onClose }: {
  member: Member
  isYou: boolean
  onNudge: () => void
  nudged: boolean
  onSwipeMore: () => void
  onCountAnyway: () => void
  onClose: () => void
}) {
  const n = member.swipes.length
  const name = isYou ? 'You' : member.name
  return (
    <>
      <motion.div className="backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="sheet" role="dialog" aria-modal="true" aria-labelledby="wait-h"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
        <div className="sheet-top" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="row" style={{ gap: 12 }}>
            <Avatar member={member} />
            <h2 className="h2" id="wait-h">Not enough swipes yet</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>
        <div className="stack" style={{ gap: 14, paddingBottom: 8 }}>
          <p className="muted">
            {name} {isYou ? 'have' : 'has'} {swipes(n)}. The app needs 8 to make more than a rough guess, so {isYou ? 'you are' : `${member.name} is`} left
            out of the ranking for now. {isYou ? 'You count' : 'They count'} automatically after {8 - n} more.
          </p>
          {isYou
            ? <button className="btn primary" onClick={() => { onClose(); onSwipeMore() }}>Swipe more</button>
            : <button className="btn primary" disabled={nudged || !member.simulated} onClick={onNudge}>{nudged ? 'Nudged' : `Nudge ${member.name}`}</button>}
          <button className="btn" onClick={() => { onCountAnyway(); onClose() }}>Count {isYou ? 'me' : 'them'} anyway</button>
          {!isYou && member.simulated && <p className="tiny muted">In this prototype the friends are simulated. A nudge makes them swipe {NUDGE_SWIPES} more places.</p>}
        </div>
      </motion.div>
    </>
  )
}
