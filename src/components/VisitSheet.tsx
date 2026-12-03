import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { Because, Restaurant } from '../types'
import { useGroup, useStore } from '../store'
import { dayLabel, type Booking } from '../model/booking'
import { VISIT_STRENGTH, learn } from '../model/learn'
import { swipeEffect } from '../model/explain'
import { featureLabel } from '../model/features'
import { WRONGS, WRONG_LABEL, visitLine, visitSwipes, type Visit, type VisitRating, type VisitWrong } from '../model/visit'
import { Charles } from './Charles'
import { Mine, Says } from './Chat'
import { XIcon } from './Icons'
import { useOverlayBeacon } from '../present/beacon'

interface Props {
  restaurant: Restaurant
  /** The table this is about, when there is still one. */
  booking?: Booking
  onClose: () => void
}

type Step = 'went' | 'rating' | 'about' | 'wrong' | 'confirm' | 'done' | 'not-gone' | 'forgotten'
const ORDER: Step[] = ['went', 'rating', 'about', 'wrong', 'confirm', 'done']

const RATING: { id: VisitRating; label: string; word: string }[] = [
  { id: 'loved', label: 'Loved it', word: 'loved' },
  { id: 'fine', label: 'It was fine', word: 'found it fine at' },
  { id: 'bad', label: 'Not for me', word: 'did not enjoy' },
]
// the same four words a swipe uses, so a visit and a swipe teach the same parts of a place
const ABOUT: { id: Because; label: string; phrase: string }[] = [
  { id: 'food', label: 'Food', phrase: 'the food' },
  { id: 'vibe', label: 'Vibe', phrase: 'the vibe' },
  { id: 'price', label: 'Price', phrase: 'the price' },
  { id: 'near', label: 'Location', phrase: 'the location' },
]
const WRONG_CHIP: Record<VisitWrong, string> = { walk: 'Longer walk', price: 'Pricier than shown', vibe: 'Different vibe', booking: 'Harder to get a table' }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

// @hcai HOR-05 Charles is unsure whether a liked picture was a good dinner, so he asks: by himself only once per table and only after the dinner is over, and anyone can tell him about any place from its sheet; at most four taps, and "Not now", "Don't ask me about this one" and "It was fine" all end it without teaching anything
/**
 * How was it? A short conversation after a booked table. Charles asks whether you went, how it was, what it was
 * about and whether he got something wrong, reads it back, and only learns from it on "Yes, remember it".
 */
export function VisitSheet({ restaurant: r, booking, onClose }: Props) {
  const { state, set } = useStore()
  const { actor, features } = useGroup()
  useOverlayBeacon('visit')
  const saved = state.visits[r.id]
  const answered = saved && saved.status !== 'skipped' ? saved : undefined

  const [step, setStep] = useState<Step>(answered ? (answered.status === 'rated' ? 'done' : 'not-gone') : 'went')
  const [rating, setRating] = useState<VisitRating | null>(answered?.rating ?? null)
  const [about, setAbout] = useState<Because | null>(answered?.because ?? null)
  const [wrong, setWrong] = useState<VisitWrong[]>(answered?.wrong ?? [])
  // what the answer changed in the member's taste, worked out when it is saved
  const [effect, setEffect] = useState('')
  // opened on an answer given earlier: no questions, he just shows it
  const hadAnswer = useRef(!!answered).current
  const [asking, setAsking] = useState(!hadAnswer)

  const closeRef = useRef<HTMLButtonElement>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [step])

  const teaches = rating === 'loved' || rating === 'bad'
  const at = (s: Step) => step === s
  const past = (s: Step) => ORDER.includes(step) && ORDER.indexOf(step) > ORDER.indexOf(s)
  const edit = (s: Step) => (step === 'done' ? undefined : () => setStep(s))
  const ratingOf = RATING.find((x) => x.id === rating)
  const aboutOf = ABOUT.find((x) => x.id === about)
  const wrongLine = wrong.map((w) => WRONG_LABEL[w]).join(', ')

  const put = (v: Visit) => set((s) => ({ visits: { ...s.visits, [r.id]: v } }))
  const forget = () => {
    set((s) => {
      const next = { ...s.visits }
      delete next[r.id]
      return { visits: next }
    })
    setStep('forgotten')
  }
  const remember = () => {
    if (!rating) return
    const visit: Visit = {
      restaurantId: r.id, by: actor.id, status: 'rated', rating,
      ...(teaches && about ? { because: about } : {}), ...(wrong.length ? { wrong } : {}),
    }
    // Right after "Yes, remember it" Charles names what got stronger in the member's taste, in the same words as the chips in Profile, with Undo next to it
    const others = Object.fromEntries(Object.entries(state.visits).filter(([id]) => id !== r.id))
    const before = learn(actor.tripPrefs, [...actor.swipes, ...visitSwipes(others, actor.id)], features, actor.muted)
    const after = learn(actor.tripPrefs, [...actor.swipes, ...visitSwipes({ ...others, [r.id]: visit }, actor.id)], features, actor.muted)
    const named = teaches ? swipeEffect(before, after, rating === 'loved').map(featureLabel) : []
    setEffect(!teaches ? 'I learned nothing from it, I only know you have been.'
      : named.length === 0 ? 'Your taste picture stays the same for now.'
      : rating === 'loved' ? `Stronger in your likes: ${named.join(', ')}.` : `Stronger in what you skip: ${named.join(', ')}.`)
    put(visit)
    setAsking(true)
    setStep('done')
  }
  const startAgain = () => { setAsking(true); setStep('went') }

  return (
    <>
      <motion.div className="backdrop over" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div className="sheet over chat-sheet" role="dialog" aria-modal="true" aria-labelledby="visit-h"
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', bounce: 0, duration: 0.35 }}>
        <div className="sheet-top" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="row" style={{ gap: 10 }}>
            <Charles size={44} />
            <div>
              <p className="eyebrow">Charles asks</p>
              <h2 className="h2" id="visit-h">How was {r.displayName}?</h2>
            </div>
          </div>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><XIcon size={20} /></button>
        </div>

        <div className="chat" aria-live="polite">
          {/* opened on an earlier answer: he shows it, and it can be changed or forgotten */}
          {hadAnswer && !asking && at('done') && saved && (
            <>
              <Says>
                You told me: <b>{visitLine(saved).toLowerCase()}</b>{saved.because ? <>, mostly for <b>{ABOUT.find((x) => x.id === saved.because)?.phrase}</b></> : null}.
                {saved.rating === 'fine' ? ' I learned nothing from it.' : ` It counts ${VISIT_STRENGTH} times as much as a swipe, only for your taste.`}
              </Says>
              {saved.wrong?.length ? <Says>Your note on what I got wrong: {saved.wrong.map((w) => WRONG_LABEL[w]).join(', ')}.</Says> : null}
              <div className="chat-actions">
                <button className="btn primary" onClick={onClose}>Thank you, Charles</button>
                <div className="chat-actions row tight">
                  <button className="btn" onClick={startAgain}>Change my answer</button>
                  <button className="btn" onClick={forget}>Forget it</button>
                </div>
              </div>
            </>
          )}
          {hadAnswer && !asking && at('not-gone') && (
            <>
              <Says>You told me you did not go. I learned nothing from it.</Says>
              <div className="chat-actions row tight">
                <button className="btn" onClick={startAgain}>We went after all</button>
                <button className="btn primary" onClick={onClose}>All good</button>
              </div>
            </>
          )}

          {asking && (ORDER.includes(step) || at('not-gone')) && (
            <>
              <Says>{booking ? <>You had a table at {r.displayName} on {dayLabel(booking.day)}. </> : null}Did you go? It takes a few taps, and you can skip any of it.</Says>
              {at('went') ? (
                <div className="chat-actions">
                  <div className="chat-actions row tight">
                    <button className="btn" onClick={() => { put({ restaurantId: r.id, by: actor.id, status: 'not-gone' }); setStep('not-gone') }}>No, we didn't</button>
                    <button className="btn primary" onClick={() => setStep('rating')}>Yes, we went</button>
                  </div>
                  {/* One tap ends the question for good: "Don't ask me about this one" is remembered, and the quiet row under Your reservations stays for a change of mind */}
                  {/* only a booked table is ever brought up by Charles, so only there is there a question to stop */}
                  {booking && <button className="link" style={{ alignSelf: 'center' }} onClick={() => { put({ restaurantId: r.id, by: actor.id, status: 'skipped' }); onClose() }}>Don't ask me about this one</button>}
                </div>
              ) : at('not-gone') ? <Mine>No, we didn't</Mine> : <Mine onEdit={edit('went')}>Yes, we went</Mine>}
            </>
          )}

          {asking && (at('rating') || past('rating')) && (
            <>
              <Says>Lovely. And how was it?</Says>
              {at('rating') ? (
                <div className="chat-actions chips">
                  {RATING.map((x) => (
                    <button key={x.id} type="button" className="chip" onClick={() => { setRating(x.id); setStep(x.id === 'fine' ? 'wrong' : 'about') }}>{x.label}</button>
                  ))}
                </div>
              ) : <Mine onEdit={edit('rating')}>{ratingOf?.label}</Mine>}
            </>
          )}

          {asking && teaches && (at('about') || past('about')) && (
            <>
              <Says>{rating === 'loved' ? 'What won you over?' : 'What put you off?'} Then I only learn from that part.</Says>
              {at('about') ? (
                <div className="chat-actions chips">
                  {ABOUT.map((x) => (
                    <button key={x.id} type="button" className="chip" onClick={() => { setAbout(x.id); setStep('wrong') }}>{x.label}</button>
                  ))}
                  <button type="button" className="chip" onClick={() => { setAbout(null); setStep('wrong') }}>All of it</button>
                </div>
              ) : <Mine onEdit={edit('about')}>{aboutOf?.label ?? 'All of it'}</Mine>}
            </>
          )}

          {asking && (at('wrong') || past('wrong')) && (
            <>
              <Says>Did I get anything wrong about the place? I can be wrong: the details I show are sample data.</Says>
              {at('wrong') ? (
                <div className="chat-actions">
                  <div className="chips" role="group" aria-label="What Charles got wrong" style={{ justifyContent: 'flex-end' }}>
                    {WRONGS.map((w) => (
                      <button key={w} type="button" className="chip" aria-pressed={wrong.includes(w)}
                        onClick={() => setWrong(wrong.includes(w) ? wrong.filter((x) => x !== w) : [...wrong, w])}>{WRONG_CHIP[w]}</button>
                    ))}
                  </div>
                  <button className="btn primary" onClick={() => setStep('confirm')}>{wrong.length ? 'That was it' : 'No, all good'}</button>
                </div>
              ) : <Mine onEdit={edit('wrong')}>{wrong.length ? cap(wrongLine) : 'No, all good'}</Mine>}
            </>
          )}

          {asking && (at('confirm') || past('confirm')) && (
            <>
              {/* @hcai FAIR-17 The answer is read back with what it will do, nothing is learned before "Yes, remember it", it is used for this member's taste only, and it can be forgotten later here or in Profile */}
              <Says>
                So: you <b>{ratingOf?.word}</b> {r.displayName}{teaches && aboutOf ? <>, mostly for <b>{aboutOf.phrase}</b></> : null}.{' '}
                {teaches
                  ? <>I would count that {VISIT_STRENGTH} times as much as a swipe, for your taste only.</>
                  : <>I would learn nothing from that and only note that you have been.</>}
                {wrong.length ? <> And I keep your note: {wrongLine}.</> : null} Shall I remember it?
              </Says>
              {at('confirm') ? (
                <>
                  <div className="chat-actions row tight">
                    <button className="btn" onClick={onClose}>No, forget it</button>
                    <button className="btn primary" onClick={remember}>Yes, remember it</button>
                  </div>
                  <p className="tiny muted" style={{ textAlign: 'center' }}>Only you see this answer. Tap an answer above to change it.</p>
                </>
              ) : <Mine>Yes, remember it</Mine>}
            </>
          )}

          {asking && at('done') && (
            <>
              <Says>Noted, thank you. {effect}</Says>
              {wrong.length > 0 && <Says>Your note stays with this place, for you. It changes nothing for the others.</Says>}
              <div className="chat-actions row tight">
                <button className="btn" onClick={forget}>Undo</button>
                <button className="btn primary" onClick={onClose}>Thank you, Charles</button>
              </div>
            </>
          )}

          {asking && at('not-gone') && (
            <>
              <Says>No matter. Then I learn nothing from it.</Says>
              <div className="chat-actions row tight">
                <button className="btn" onClick={forget}>Undo</button>
                <button className="btn primary" onClick={onClose}>Thank you, Charles</button>
              </div>
            </>
          )}

          {at('forgotten') && (
            <>
              <Says>Forgotten. Your taste is as it was before I asked.</Says>
              <div className="chat-actions"><button className="btn primary" onClick={onClose}>Thank you, Charles</button></div>
            </>
          )}
          <div ref={end} />
        </div>
      </motion.div>
    </>
  )
}

/**
 * The way into the visit conversation from any place's sheet, booked or not: "Been here? Tell Charles",
 * or what the member told him already ("Been there · You loved it"), which opens the answer to change or forget.
 */
export function VisitLink({ restaurantId, onOpen }: { restaurantId: string; onOpen: () => void }) {
  const { state } = useStore()
  const told = visitLine(state.visits[restaurantId])
  return (
    <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={onOpen}>
      {told ? `Been there · ${told}` : 'Been here? Tell Charles'}
    </button>
  )
}
