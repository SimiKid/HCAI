import { useState } from 'react'
import type { Place, Restaurant } from '../types'
import type { Choice } from './SwipeCard'
import { CUISINE_LABEL, distanceKm } from '../model/features'
import { price, walk } from './Bits'
import { HeartIcon, StarIcon, WalkIcon, XIcon } from './Icons'

const STEP = 20

interface Props {
  /** The places not answered yet, in deck order. */
  places: Restaurant[]
  /** Where walking times start: the group's stay, as on the cards. */
  from: Place
  onDecide: (r: Restaurant, choice: Choice) => void
  onOpen: (id: string) => void
}

/**
 * The swipe deck as a plain list: the same places in the same order, and on each row the same three answers
 * as the card (skip, don't mind, like), with the same learning. A row leaves the list once it is answered.
 */
export function SwipeList({ places, from, onDecide, onOpen }: Props) {
  // a long deck is shown in steps, so the list stays quick on a phone
  const [shown, setShown] = useState(STEP)
  return (
    <div className="stack" style={{ gap: 10 }}>
      <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 10 }} aria-label="Places to answer">
        {places.slice(0, shown).map((r) => (
          <li key={r.id} className="swipe-row">
            <button type="button" className="swipe-row-main" onClick={() => onOpen(r.id)} aria-label={`${r.displayName}, details`}>
              <img className="thumb" src={r.photos[0].src} alt="" loading="lazy" />
              <span className="grow stack" style={{ gap: 4 }}>
                <span className="rank-name">{r.displayName}</span>
                <span className="meta">
                  <span>{CUISINE_LABEL[r.primaryType]}</span>
                  <span aria-label={`Price level ${r.priceLevel} of 4`}>{price(r.priceLevel)}</span>
                  <span className="fact"><StarIcon size={12} />{r.rating.toFixed(1)}</span>
                </span>
                <span className="meta"><span className="fact"><WalkIcon size={14} />{walk(distanceKm(from, r.location))}</span></span>
              </span>
            </button>
            <div className="swipe-row-acts" role="group" aria-label={`Your answer for ${r.displayName}`}>
              <button type="button" className="btn slim" onClick={() => onDecide(r, false)}><XIcon size={18} />Skip</button>
              <button type="button" className="btn slim" onClick={() => onDecide(r, null)}>Don't mind</button>
              <button type="button" className="btn slim primary" onClick={() => onDecide(r, true)}><HeartIcon size={18} />Like</button>
            </div>
          </li>
        ))}
      </ul>
      {places.length > shown && (
        <button type="button" className="btn" onClick={() => setShown(shown + STEP)}>
          Show {Math.min(STEP, places.length - shown)} more
        </button>
      )}
    </div>
  )
}
