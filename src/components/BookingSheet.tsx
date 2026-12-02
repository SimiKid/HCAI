import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { Member, Restaurant } from '../types'
import { useStore } from '../store'
import { LEAD_LABEL, bookingRef, dayLabel, dietNote, leadOf, tripDays, type Booking } from '../model/booking'
import { CheckIcon, ClockIcon, WalkIcon, XIcon } from './Icons'

interface Props {
  restaurant: Restaurant
  /** Everyone at the table: the party size starts here, and their diets go into the note. */
  members: Member[]
  onClose: () => void
}

type Step = 'choose' | 'review' | 'done'

// @hcai NOR-05 Booking takes two steps: choose, then a review that says exactly what will be sent, and nothing is booked before Confirm
/** Book a table at one place: party size, day and time, an optional note about diets, a review, then confirm. */
export function BookingSheet({ restaurant: r, members, onClose }: Props) {
  const { state, set } = useStore()
  const days = tripDays(state.trip.from, state.trip.to)
  const existing = state.bookings[r.id]
  const { walkIn } = r.sample.booking
  const walkInUpTo = r.sample.reservation.walkInUpTo
  const note = dietNote(members)

  const [step, setStep] = useState<Step>(existing ? 'done' : 'choose')
  const [size, setSize] = useState(existing?.size ?? members.length)
  const [day, setDay] = useState(existing?.day ?? days[0] ?? '')
  const [time, setTime] = useState<string | null>(existing?.time ?? null)
  const [withNote, setWithNote] = useState(true)
  // an easy walk-in place offers walking in first; booking stays one tap away
  const [wantsTable, setWantsTable] = useState(walkIn !== 'easy' || size > walkInUpTo)
  const [cancelling, setCancelling] = useState(false)
  const [shared, setShared] = useState('')

  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const slots = r.sample.reservation.slots
  const fits = (maxParty: number) => size <= maxParty
  // a time that no longer fits the party size is let go, so Review never shows a table that is too small
  const chosen = slots.find((s) => s.time === time && fits(s.maxParty)) ? time : null
  const booking: Booking | null = chosen && day
    ? { restaurantId: r.id, day, time: chosen, size, note: withNote ? note : '', ref: bookingRef(r.id, day, chosen) }
    : null
  const shown = existing ?? booking

  const confirm = () => {
    if (!booking) return
    set((s) => ({ bookings: { ...s.bookings, [r.id]: booking } }))
    setStep('done')
  }
  const cancelBooking = () => {
    set((s) => {
      const next = { ...s.bookings }
      delete next[r.id]
      return { bookings: next }
    })
    setCancelling(false)
    setStep('choose')
  }
  const share = async () => {
    if (!shown) return
    const text = `Table booked at ${r.displayName}: ${dayLabel(shown.day)}, ${shown.time}, ${shown.size} people. Ref ${shown.ref}.`
    try {
      if (typeof navigator.share === 'function') await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); setShared('Copied. Paste it in your group chat.') }
    } catch { /* the person closed the share sheet */ }
  }

  return (
    <>
      <motion.div className="backdrop over" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="sheet over" role="dialog" aria-modal="true" aria-labelledby="book-h"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
        <div className="sheet-top" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p className="eyebrow">{step === 'done' ? 'Booked' : step === 'review' ? 'Check and confirm' : 'Book a table'}</p>
            <h2 className="h2" id="book-h">{r.displayName}</h2>
          </div>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>

        {step === 'choose' && (
          <div className="stack" style={{ gap: 18 }}>
            <p className="book-lead">
              {walkIn === 'easy' ? <WalkIcon size={16} /> : <ClockIcon size={16} />}
              {walkIn === 'easy' && size > walkInUpTo ? `Walk-ins up to ${walkInUpTo}, book for ${size}` : LEAD_LABEL[leadOf(r)]}
            </p>

            <div className="book-field">
              <span className="label" id="size-l">People</span>
              <div className="stepper" role="group" aria-labelledby="size-l">
                <button type="button" aria-label="One person fewer" disabled={size <= 1} onClick={() => setSize(size - 1)}>−</button>
                <span aria-live="polite">{size}</span>
                <button type="button" aria-label="One person more" disabled={size >= 12} onClick={() => setSize(size + 1)}>+</button>
              </div>
            </div>

            {walkIn === 'easy' && !wantsTable ? (
              <div className="stack" style={{ gap: 10 }}>
                <div className="book-card">
                  <p className="strong">No booking needed</p>
                  <p className="small muted">
                    {size <= walkInUpTo
                      ? `Walk-ins are easy here for up to ${walkInUpTo} people. Your group of ${size} fits.`
                      : `Walk-ins are easy for up to ${walkInUpTo} people. A group of ${size} is better off booking.`}
                  </p>
                </div>
                <button className="btn primary" onClick={onClose}>We'll walk in</button>
                <button className="btn" onClick={() => setWantsTable(true)}>Book a table anyway</button>
              </div>
            ) : (
              <>
                <div className="book-field">
                  <span className="label" id="day-l">Day</span>
                  <div className="chips scroll" role="radiogroup" aria-labelledby="day-l">
                    {days.map((d) => (
                      <button key={d} type="button" role="radio" className="chip" aria-checked={day === d} onClick={() => setDay(d)}>{dayLabel(d)}</button>
                    ))}
                  </div>
                </div>
                <div className="book-field">
                  <span className="label" id="time-l">Time</span>
                  <div className="slot-grid" role="radiogroup" aria-labelledby="time-l">
                    {slots.map((s) => {
                      const ok = fits(s.maxParty)
                      return (
                        <button key={s.time} type="button" role="radio" className="slot" aria-checked={chosen === s.time} disabled={!ok}
                          aria-label={ok ? s.time : `${s.time}, no table for ${size}`} onClick={() => setTime(s.time)}>
                          {s.time}{!ok && <small>full for {size}</small>}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {note && (
                  <label className="book-note">
                    <input type="checkbox" checked={withNote} onChange={(e) => setWithNote(e.target.checked)} />
                    <span>Tell the restaurant: <b>{note}</b>. <span className="muted">No names.</span></span>
                  </label>
                )}
                <button className="btn primary" disabled={!booking} onClick={() => setStep('review')}>Review booking</button>
                <p className="tiny muted" style={{ textAlign: 'center' }}>Nothing is booked until you confirm on the next screen.</p>
              </>
            )}
          </div>
        )}

        {step === 'review' && booking && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="book-card">
              <p className="strong">Book this table?</p>
              <ul className="book-sum">
                <li><span>When</span><b>{dayLabel(booking.day)}, {booking.time}</b></li>
                <li><span>People</span><b>{booking.size}</b></li>
                <li><span>Name</span><b>{state.name.trim() || 'You'}</b></li>
                {booking.note && <li><span>Note</span><b>{booking.note}</b></li>}
              </ul>
              <p className="tiny muted">Free cancellation up to 2 hours before. Sample: in this prototype nothing reaches the restaurant.</p>
            </div>
            <div className="row">
              <button className="btn" onClick={() => setStep('choose')}>Back</button>
              <button className="btn primary" onClick={confirm}>Confirm</button>
            </div>
          </div>
        )}

        {step === 'done' && shown && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="book-card done">
              <span className="book-done-icon" aria-hidden="true"><CheckIcon size={22} strokeWidth={2.6} /></span>
              <div>
                <p className="strong">Table reserved</p>
                <p className="small">{dayLabel(shown.day)}, {shown.time} · {shown.size} people · <span style={{ whiteSpace: 'nowrap' }}>Ref {shown.ref}</span></p>
                {shown.note && <p className="tiny muted">Note to the restaurant: {shown.note}</p>}
              </div>
            </div>
            <button className="btn primary" onClick={share}>Share with the group</button>
            {shared && <p className="tiny muted" role="status" style={{ textAlign: 'center' }}>{shared}</p>}
            {!cancelling
              ? <button className="btn" onClick={() => setCancelling(true)}>Cancel booking</button>
              : (
                <div className="book-card warn stack" style={{ gap: 10 }}>
                  <p className="strong">Cancel this table?</p>
                  <div className="row">
                    <button className="btn" onClick={() => setCancelling(false)}>Keep it</button>
                    <button className="btn danger" onClick={cancelBooking}>Cancel table</button>
                  </div>
                </div>
              )}
          </div>
        )}
      </motion.div>
    </>
  )
}
