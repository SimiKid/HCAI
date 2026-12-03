import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import type { Restaurant } from '../types'
import { CUISINE_LABEL } from '../model/features'
import { leadOf } from '../model/booking'
import { count, km, price } from './Bits'
import { DataNote, Gallery } from './Gallery'
import { LeadLine } from './RankRow'
import { HeartIcon, StarIcon, XIcon } from './Icons'
import { VisitLink } from './VisitSheet'

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

interface Props {
  restaurant: Restaurant
  distanceKm: number
  hotelLabel: string
  onClose: () => void
  /** Only from the swipe deck: like or skip right from the sheet. */
  onDecide?: (liked: boolean) => void
  onUnsure?: () => void
  /** A line above the facts, for example "You liked this". */
  note?: string
  /** Shows a Book button; Book is left out on the swipe deck, where the choice is like or skip. */
  onBook?: () => void
  /** Label of the Book button. */
  bookLabel?: string
  /** Shows "Been here? Tell Charles", which opens the visit conversation. Left out on the swipe deck. */
  onVisited?: () => void
}

/** A closer look at one place: from the swipe deck before deciding, or from the Restaurants tab. */
export function PlaceSheet({ restaurant: r, distanceKm, hotelLabel, onClose, onDecide, onUnsure, note, onBook, bookLabel = 'Book a table', onVisited }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <>
      <motion.div className="backdrop" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
      <motion.div className="sheet" role="dialog" aria-modal="true" aria-label={r.displayName}
        initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ type: 'tween', duration: 0.25, ease: 'easeOut' }}>
        <div className="sheet-top">
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>
        <div className="stack">
          <Gallery restaurant={r} />
          <div className="stack" style={{ gap: 4 }}>
            <h2 className="title" style={{ fontSize: '1.5rem' }}>{r.displayName}</h2>
            {note && <p className="liked-note"><HeartIcon size={14} />{note}</p>}
            <div className="meta">
              <span>{CUISINE_LABEL[r.primaryType]}</span>
              <span>{price(r.priceLevel)}</span>
              <span className="fact"><StarIcon size={13} />{r.rating.toFixed(1)} ({count(r.userRatingCount)} reviews)</span>
              <span>{km(distanceKm)} from {hotelLabel}</span>
            </div>
            <p className="small muted">{r.formattedAddress}</p>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">The vibe</p>
            <div className="chips">{r.sample.vibes.map((v) => <span key={v} className="chip static lav">{cap(v)}</span>)}</div>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">Works for</p>
            <div className="chips">
              {r.sample.dietOptions.length
                ? r.sample.dietOptions.map((d) => <span key={d} className="chip static">{cap(d)}</span>)
                : <span className="small muted">No special diets listed</span>}
            </div>
            {r.sample.allergens.length > 0 && <p className="small muted">Hard to avoid here: {r.sample.allergens.join(', ')}.</p>}
          </div>
          <div className="stack" style={{ gap: 4 }}>
            <p className="label">How to book</p>
            <LeadLine lead={leadOf(r)} />
          </div>
          {onDecide && (
            <div className="row">
              <button className="btn" onClick={() => onDecide(false)}><XIcon size={20} />Skip</button>
              {onUnsure && <button className="btn" style={{ flex: '0 0 auto', paddingInline: 14 }} onClick={onUnsure}>Don't mind</button>}
              <button className="btn primary" onClick={() => onDecide(true)}><HeartIcon size={20} />Like</button>
            </div>
          )}
          {onBook && <button className="btn primary" onClick={onBook}>{bookLabel}</button>}
          {onVisited && <VisitLink restaurantId={r.id} onOpen={onVisited} />}
          <DataNote restaurant={r} />
        </div>
      </motion.div>
    </>
  )
}
