import { useEffect, useRef, useState } from 'react'
import type { Stay } from '../types'
import { resolveStay } from '../data/source'
import { TRIP_CITY } from '../data/local'
import { useStore } from '../store'
import { BackButton, StepBar, tripDates } from '../components/Bits'
import { Charles } from '../components/Charles'
import { Dots, Mine, Says } from '../components/Chat'
import { DateFields, InviteCard, JoinedList, StayPicker, newCode, type SetStay } from './JoinTrip'
import '../styles/setup.css'

/** What Charles asks, in order. 'done' is the hand-over: the trip exists, he gives the code and shows who joined. */
type Step = 'stay' | 'dates' | 'confirm' | 'working' | 'done'
const ORDER: Step[] = ['stay', 'dates', 'confirm', 'working', 'done']

// @hcai HCAI-03 Charles sets up a trip only with approval: he asks where and when one at a time, the answers stay in the thread to change, he reads them back, and no trip or code exists before "Create the trip"
/**
 * Step 2 for someone who starts a trip: a conversation with Charles. He asks where the group stays and when,
 * reads it back, and only then creates the trip, hands over the code and the invite link and shows who joined.
 */
export function CreateTrip() {
  const { state, set } = useStore()
  // the trip exists once its starter confirmed: from then on the thread only shows what was set
  const created = state.stage === 'invite'
  const [step, setStep] = useState<Step>(created ? 'done' : 'stay')
  // the draft lives here and nowhere else until "Create the trip"
  const [stay, setStayDraft] = useState<Stay | null>(created ? state.trip.stay : null)
  const [dates, setDates] = useState({ from: state.trip.from, to: state.trip.to })
  const setStay: SetStay = (next) => {
    const value = typeof next === 'function' ? next(stay) : next
    setStayDraft(value)
    // a preset area is a complete answer, a custom place still needs its name and pin
    if (value?.kind === 'area') setStep('dates')
  }
  const changeDates = (p: { from?: string; to?: string }) => setDates((d) => {
    const next = { ...d, ...p }
    return next.to < next.from ? { ...next, to: next.from } : next
  })
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [step, stay?.kind])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const at = (s: Step) => step === s
  const past = (s: Step) => ORDER.indexOf(step) > ORDER.indexOf(s)
  const editable = step !== 'working' && !created
  const where = stay ? resolveStay(stay).label : ''
  const when = tripDates(dates.from, dates.to)

  const create = () => {
    if (!stay) return
    setStep('working')
    timer.current = setTimeout(() => {
      set({ stage: 'invite', trip: { code: newCode(), role: 'owner', stay, from: dates.from, to: dates.to } })
      setStep('done')
    }, 1300)
  }

  return (
    <div className="screen-form">
      <div className="screen">
        <div className="stack" style={{ gap: 20 }}>
          <div className="stack" style={{ gap: 8 }}>
            <BackButton onClick={() => set({ stage: 'trip' })} />
            <StepBar step={2} />
            <p className="eyebrow">Step 2 of 4{created ? ` · Trip ${state.trip.code}` : ''}</p>
            <div className="row" style={{ gap: 12 }}>
              <span className="chat-face"><Charles size={52} /></span>
              <div>
                <p className="eyebrow">{created ? 'Charles set it up' : 'Charles sets it up'}</p>
                <h1 className="title">Your new trip</h1>
              </div>
            </div>
          </div>

          <div className="chat" aria-live="polite">
            <Says>A new trip, splendid! I only know {TRIP_CITY} in this prototype, so {TRIP_CITY} it is.</Says>
            <Says>Where are you staying? Walking times will start from there.</Says>
            {at('stay') ? (
              <div className="chat-actions">
                <StayPicker stay={stay} onChange={setStay} bare />
                {stay?.kind === 'custom' && <button className="btn primary" onClick={() => setStep('dates')}>{stay.label.trim() ? `We stay at ${stay.label.trim()}` : 'We stay at the pin'}</button>}
              </div>
            ) : <Mine onEdit={editable ? () => setStep('stay') : undefined}>{where}</Mine>}

            {(at('dates') || past('dates')) && (
              <>
                <Says>Very good, {where}. And when are you there?</Says>
                {at('dates') ? (
                  <div className="chat-actions">
                    <DateFields from={dates.from} to={dates.to} onChange={changeDates} />
                    <button className="btn primary" disabled={!when} onClick={() => setStep('confirm')}>{when || 'Pick both dates'}</button>
                  </div>
                ) : <Mine onEdit={editable ? () => setStep('dates') : undefined}>{when}</Mine>}
              </>
            )}

            {(at('confirm') || past('confirm')) && (
              <>
                <Says>So that is <b>{TRIP_CITY}</b>, staying in <b>{where}</b>, <b>{when}</b>. Everyone who joins will see this. Shall I set up the trip?</Says>
                {at('confirm') ? (
                  <>
                    <div className="chat-actions row">
                      <button className="btn" onClick={() => { setStayDraft(null); setStep('stay') }}>Start over</button>
                      <button className="btn primary" onClick={create}>Create the trip</button>
                    </div>
                    <p className="tiny muted" style={{ textAlign: 'center' }}>Nothing is created until you say so. Tap an answer above to change it.</p>
                  </>
                ) : <Mine>Create the trip</Mine>}
              </>
            )}

            {at('working') && <Says>One moment, I'm laying the table<Dots /></Says>}

            {at('done') && (
              <>
                <Says>Done! Your trip is set up. You can still change the stay and the dates in Our trip.</Says>
                <Says>Here is your trip code. Send it to your friends: everyone swipes on their own phone.</Says>
                <InviteCard code={state.trip.code} />
                <Says>I will show you here who has joined. More people can come later, too.</Says>
                <JoinedList />
              </>
            )}
            <div ref={end} />
          </div>
        </div>
      </div>
      {at('done') && (
        <div className="screen-foot">
          <button className="btn primary" onClick={() => set({ stage: 'intro-wishes' })}>Continue</button>
        </div>
      )}
    </div>
  )
}
