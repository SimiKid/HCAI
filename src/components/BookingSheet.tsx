import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { Member, Restaurant } from '../types'
import { useStore } from '../store'
import { bookingRef, dayLabel, dietNote, tripDays, type Booking } from '../model/booking'
import { Charles } from './Charles'
import { XIcon } from './Icons'

interface Props {
  restaurant: Restaurant
  /** Everyone at the table: the party size starts here, and their diets go into the note. */
  members: Member[]
  onClose: () => void
}

/** The questions Charles asks, in order. 'walkin' only at easy walk-in places, 'note' only when there is something to tell. */
type Step = 'walkin' | 'size' | 'day' | 'time' | 'note' | 'confirm' | 'working' | 'done' | 'cancel'

const pop = { initial: { opacity: 0, scale: 0.9, y: 6 }, animate: { opacity: 1, scale: 1, y: 0 }, transition: { type: 'spring' as const, bounce: 0.25, duration: 0.4 } }

/** One line from Charles, as a speech bubble. */
const Says = ({ children }: { children: ReactNode }) => <motion.p className="chat-charles" {...pop}>{children}</motion.p>
/** What the member answered. A tap goes back to that question. */
const Mine = ({ children, onEdit }: { children: ReactNode; onEdit?: () => void }) => (
  <motion.button type="button" className="chat-mine" {...pop} onClick={onEdit} disabled={!onEdit} aria-label={onEdit ? `Change: ${String(children)}` : undefined}>{children}</motion.button>
)

// @hcai NOR-05 Charles takes the booking as a short conversation, one question at a time, reads the whole order back, and books nothing before "Book it"
/** Booking as a conversation: Charles asks, the member taps an answer, he reads it back, books, and confirms. */
export function BookingSheet({ restaurant: r, members, onClose }: Props) {
  const { state, set } = useStore()
  const days = tripDays(state.trip.from, state.trip.to)
  const existing = state.bookings[r.id]
  const walkIn = r.sample.booking.walkIn === 'easy'
  const walkInUpTo = r.sample.reservation.walkInUpTo
  const note = dietNote(members)
  const slots = r.sample.reservation.slots
  const name = state.name.trim() || 'you'

  const [size, setSize] = useState(existing?.size ?? members.length)
  const [day, setDay] = useState(existing?.day ?? '')
  const [time, setTime] = useState(existing?.time ?? '')
  const [withNote, setWithNote] = useState<boolean | null>(null)
  const [step, setStep] = useState<Step>(existing ? 'done' : walkIn && members.length <= walkInUpTo ? 'walkin' : 'size')
  const [shared, setShared] = useState('')
  const [cancelled, setCancelled] = useState(false)
  // opened on an existing booking: no questions, he just shows it
  const hadBooking = useRef(!!existing).current

  const closeRef = useRef<HTMLButtonElement>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // the thread follows the conversation
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [step])

  const order: Step[] = ['size', 'day', 'time', ...(note ? ['note' as const] : []), 'confirm', 'working', 'done']
  const past = (s: Step) => order.indexOf(step) > order.indexOf(s) && order.includes(step)
  const at = (s: Step) => step === s
  const booking: Booking = { restaurantId: r.id, day, time, size, note: withNote ? note : '', ref: bookingRef(r.id, day, time) }
  const shown = existing ?? booking

  const book = () => {
    setStep('working')
    // Charles "makes the call": a short moment, then the table is his to confirm
    setTimeout(() => {
      set((s) => ({ bookings: { ...s.bookings, [r.id]: booking } }))
      setStep('done')
    }, 1400)
  }
  const cancelBooking = () => {
    set((s) => {
      const next = { ...s.bookings }
      delete next[r.id]
      return { bookings: next }
    })
    setCancelled(true)
  }
  const share = async () => {
    const text = `Table booked at ${r.displayName}: ${dayLabel(shown.day)}, ${shown.time}, ${shown.size} people. Ref ${shown.ref}.`
    try {
      if (typeof navigator.share === 'function') await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); setShared('Copied. Paste it in your group chat.') }
    } catch { /* the person closed the share sheet */ }
  }

  return (
    <>
      <motion.div className="backdrop over" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="sheet over chat-sheet" role="dialog" aria-modal="true" aria-labelledby="book-h"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
        <div className="sheet-top" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="row" style={{ gap: 10 }}>
            <Charles size={44} />
            <div>
              <p className="eyebrow">Charles is booking</p>
              <h2 className="h2" id="book-h">{r.displayName}</h2>
            </div>
          </div>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>

        <div className="chat" aria-live="polite">
          {/* an easy walk-in place: he says so first */}
          {at('walkin') && (
            <>
              <Says>No need to book here. Walk-ins are easy for up to {walkInUpTo}, and you are {members.length}.</Says>
              <div className="chat-actions">
                <button className="btn primary" onClick={onClose}>We'll walk in</button>
                <button className="btn" onClick={() => setStep('size')}>Book a table anyway</button>
              </div>
            </>
          )}

          {order.includes(step) && !hadBooking && (
            <>
              <Says>Certainly! A table at {r.displayName}. For how many?</Says>
              {at('size') ? (
                <div className="chat-actions row">
                  <div className="stepper" role="group" aria-label="People">
                    <button type="button" aria-label="One person fewer" disabled={size <= 1} onClick={() => setSize(size - 1)}>−</button>
                    <span aria-live="polite">{size}</span>
                    <button type="button" aria-label="One person more" disabled={size >= 12} onClick={() => setSize(size + 1)}>+</button>
                  </div>
                  <button className="btn primary" style={{ width: 'auto' }} onClick={() => setStep('day')}>{size} {size === 1 ? 'person' : 'people'}</button>
                </div>
              ) : <Mine onEdit={step === 'working' ? undefined : () => setStep('size')}>{size} {size === 1 ? 'person' : 'people'}</Mine>}
            </>
          )}

          {(at('day') || past('day')) && !hadBooking && (
            <>
              <Says>Very good. Which day?</Says>
              {at('day') ? (
                <div className="chat-actions chips">
                  {days.map((d) => <button key={d} type="button" className="chip" onClick={() => { setDay(d); setStep('time') }}>{dayLabel(d)}</button>)}
                </div>
              ) : <Mine onEdit={step === 'working' ? undefined : () => setStep('day')}>{dayLabel(day)}</Mine>}
            </>
          )}

          {(at('time') || past('time')) && !hadBooking && (
            <>
              <Says>And what time? {slots.some((s) => s.maxParty < size) && `I crossed out the tables too small for ${size}.`}</Says>
              {at('time') ? (
                <div className="chat-actions slot-grid">
                  {slots.map((s) => (
                    <button key={s.time} type="button" className="slot" disabled={s.maxParty < size}
                      aria-label={s.maxParty < size ? `${s.time}, no table for ${size}` : s.time}
                      onClick={() => { setTime(s.time); setStep(note ? 'note' : 'confirm') }}>{s.time}</button>
                  ))}
                </div>
              ) : <Mine onEdit={step === 'working' ? undefined : () => setStep('time')}>{time}</Mine>}
            </>
          )}

          {note && (at('note') || past('note')) && !hadBooking && (
            <>
              <Says>Shall I tell them about your group's needs? I would say <b>{note}</b>. I never mention names.</Says>
              {at('note') ? (
                <div className="chat-actions row">
                  <button className="btn" onClick={() => { setWithNote(false); setStep('confirm') }}>No, thank you</button>
                  <button className="btn primary" onClick={() => { setWithNote(true); setStep('confirm') }}>Yes, tell them</button>
                </div>
              ) : <Mine onEdit={step === 'working' ? undefined : () => setStep('note')}>{withNote ? 'Yes, tell them' : 'No, thank you'}</Mine>}
            </>
          )}

          {(at('confirm') || past('confirm')) && !hadBooking && (
            <>
              <Says>
                So that is <b>{dayLabel(day)}, {time}</b>, for <b>{size}</b>, in the name of <b>{name}</b>{withNote ? <>, and I mention <b>{note}</b></> : null}. Shall I book it?
              </Says>
              {at('confirm') ? (
                <>
                  <div className="chat-actions row">
                    <button className="btn" onClick={() => setStep('size')}>Start over</button>
                    <button className="btn primary" onClick={book}>Book it</button>
                  </div>
                  <p className="tiny muted" style={{ textAlign: 'center' }}>Nothing is booked until you say so. Tap an answer above to change it.</p>
                </>
              ) : <Mine>Book it</Mine>}
            </>
          )}

          {at('working') && <Says>One moment, I'm on it<span className="chat-dots" aria-hidden="true"><i /><i /><i /></span></Says>}

          {at('done') && !cancelled && (
            <>
              <Says>{hadBooking ? 'You already have a table here.' : 'Done! Your table is reserved.'}</Says>
              <motion.div className="book-card done" {...pop}>
                <div>
                  <p className="strong">{dayLabel(shown.day)}, {shown.time} · {shown.size} people</p>
                  <p className="small">Reference <span style={{ whiteSpace: 'nowrap' }}>{shown.ref}</span></p>
                  {shown.note && <p className="tiny muted">I told them: {shown.note}</p>}
                  <p className="tiny muted">Free cancellation up to 2 hours before. Sample: in this prototype nothing reaches the restaurant.</p>
                </div>
              </motion.div>
              <div className="chat-actions">
                <button className="btn primary" onClick={share}>Share with the group</button>
                {shared && <p className="tiny muted" role="status" style={{ textAlign: 'center' }}>{shared}</p>}
                <button className="btn" onClick={() => setStep('cancel')}>Cancel this table</button>
              </div>
            </>
          )}

          {at('cancel') && !cancelled && (
            <>
              <Says>Shall I cancel your table on {dayLabel(shown.day)} at {shown.time}?</Says>
              <div className="chat-actions row">
                <button className="btn" onClick={() => setStep('done')}>No, keep it</button>
                <button className="btn danger" onClick={cancelBooking}>Yes, cancel it</button>
              </div>
            </>
          )}

          {cancelled && (
            <>
              <Says>Cancelled. The table is free again.</Says>
              <div className="chat-actions"><button className="btn primary" onClick={onClose}>Thank you, Charles</button></div>
            </>
          )}
          <div ref={end} />
        </div>
      </motion.div>
    </>
  )
}
