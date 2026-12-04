import { useMemo, useRef, useState } from 'react'
import type { Because, Restaurant, Swipe } from '../types'
import { useGroup, useStore } from '../store'
import { deckOrder } from '../data/members'
import { distanceKm, featureLabel } from '../model/features'
import { swipeEffect } from '../model/explain'
import { confidence, learn } from '../model/learn'
import { tableMatch, type TableMatch } from '../model/match'
import { groupPlaces } from '../model/rank'
import { AnimatePresence, motion } from 'framer-motion'
import { Charles } from '../components/Charles'
import { SwipeCard, type Choice, type SwipeCardHandle } from '../components/SwipeCard'
import { PlaceSheet } from '../components/PlaceSheet'
import { GroupTable } from '../components/GroupTable'
import { TableMatchOverlay } from '../components/TableMatch'
import { Segmented, swipes } from '../components/Bits'
import { SwipeList } from '../components/SwipeList'
import { ConfidenceDots } from '../components/ConfidenceDots'
import { HeartIcon, UndoIcon, XIcon } from '../components/Icons'

/** `label` is on the chip, `phrase` is used in the sentence after a tap. */
const PEEK_AT = [2, 6, 11, 17, 24, 32]
const PEEK_LIKE = ['Aaah, interesting!', 'Good taste!', 'Noted!', 'Oh, I see!']
const PEEK_SKIP = ['Understood!', 'Not that one, noted.', 'Aaah, interesting!']

const WHY: { id: Because; label: string; phrase: string }[] = [
  { id: 'food', label: 'Food', phrase: 'The food' },
  { id: 'vibe', label: 'Vibe', phrase: 'The vibe' },
  { id: 'price', label: 'Price', phrase: 'The price' },
  { id: 'near', label: 'Location', phrase: 'The location' },
]

export function SwipeScreen({ goToRanking }: { goToRanking: () => void }) {
  const { state, set, restaurants } = useStore()
  const { actor, hotel, members, features } = useGroup()
  // the place whose details are open: the current card, or any row of the list
  const [moreId, setMoreId] = useState<string | null>(null)
  const view = state.swipeView
  // how many others liked the place I just liked, as a number only
  const [echo, setEcho] = useState<{ name: string; fans: number; key: number } | null>(null)
  // the question names the place, because the next card is already on screen when it shows
  const [ask, setAsk] = useState<{ liked: boolean; name: string } | null>(null)
  const [match, setMatch] = useState<{ restaurant: Restaurant; match: TableMatch } | null>(null)
  const card = useRef<SwipeCardHandle>(null)
  const [feedback, setFeedback] = useState('')
  const [peek, setPeek] = useState<{ text: string; key: number } | null>(null)

  // the deck only changes when someone's diet or allergies change, not on every swipe
  const dietKey = members.map((m) => [...m.diets, ...m.allergies, ...(m.preferDiets ?? []).map((d) => `prefer:${d}`)].join(',')).join('|')
  const deck = useMemo(
    // a place that one member cannot eat at never reaches the group ranking, so nobody spends a swipe on it
    () => groupPlaces(deckOrder(restaurants, features), members),
    [restaurants, features, dietKey], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const mine = state.swipes[actor.id] ?? []
  // the next cards are the places not swiped yet, so the deck ends after one pass and never repeats
  const swipedIds = new Set(mine.map((s) => s.restaurantId))
  const todo = deck.filter((r) => !swipedIds.has(r.id))
  const current = todo[0] ?? null
  const next = todo[1] ?? null
  const conf = confidence(actor.swipes.length)
  const hidden = restaurants.length - deck.length
  const others = useMemo(() => deck.filter((r) => r.id !== current?.id).map((r) => r.location), [deck, current?.id])

  // What a swipe changed, in the words of the taste chips in Profile. Both read the same weights
  // with the same threshold, so this line can never say something that the Profile contradicts.
  const effectLine = (before: Swipe[], after: Swipe[], liked: boolean): string => {
    const visits = actor.visits ?? []
    const weightsBefore = learn(actor.tripPrefs, [...before, ...visits], features, actor.muted)
    const weightsAfter = learn(actor.tripPrefs, [...after, ...visits], features, actor.muted)
    const named = swipeEffect(weightsBefore, weightsAfter, liked).map(featureLabel)
    if (named.length === 0) return ''
    return liked ? `Stronger in your likes: ${named.join(', ')}.` : `Stronger in what you skip: ${named.join(', ')}.`
  }

  // one answer to one place, from the card or from a row of the list: the same swipe, the same learning
  const decideOn = (place: Restaurant, choice: Choice) => {
    if (choice === null) {
      // the card leaves the deck, nothing is learned, no question and no match
      const pass: Swipe = { restaurantId: place.id, liked: false, unsure: true }
      set((s) => ({ swipes: { ...s.swipes, [actor.id]: [...(s.swipes[actor.id] ?? []), pass] } }))
      setAsk(null)
      setMatch(null)
      setEcho(null)
      setFeedback(`You don't mind ${place.displayName} either way. The app learns nothing from it.`)
      return
    }
    const liked = choice
    const swipe: Swipe = { restaurantId: place.id, liked }
    set((s) => ({
      swipes: { ...s.swipes, [actor.id]: [...(s.swipes[actor.id] ?? []), swipe] },
    }))
    // the why question comes after the swipe, never before it
    setAsk({ liked, name: place.displayName })
    // a table match is only shown after my own like, and only real swipes of the others count
    const found = liked ? tableMatch(place.id, actor.id, members) : null
    setMatch(found ? { restaurant: place, match: found } : null)
    // @hcai AMR-05 Others' likes show only after my own like and only as a count ("2 friends liked this"), never as faces or names, so nobody feels watched
    const fans = liked
      ? members.filter((m) => m.id !== actor.id && m.swipes.some((s) => s.restaurantId === place.id && s.liked)).length
      : 0
    setEcho(fans > 0 ? { name: place.displayName, fans, key: mine.length } : null)
    // @hcai AMR-16 After each swipe one line names what got stronger in the member's taste, in the same words as the chips in Profile
    setFeedback(effectLine(actor.swipes, [...actor.swipes, swipe], liked) || 'Noted. Your taste picture stays the same for now.')
    // now and then Charles looks in with a word, then leaves again: after swipe 2, 6, 11, 17, ...
    const n = actor.swipes.length + 1
    if (PEEK_AT.includes(n)) {
      const lines = liked ? PEEK_LIKE : PEEK_SKIP
      setPeek({ text: lines[PEEK_AT.indexOf(n) % lines.length], key: n })
      setTimeout(() => setPeek((p) => (p?.key === n ? null : p)), 1900)
    }
  }
  const decide = (choice: Choice) => { if (current) decideOn(current, choice) }
  // @hcai AMR-15 One optional tap after a swipe says what it was about (food, vibe, price or location), beyond like and skip
  const because = (b: Because, phrase: string) => {
    set((s) => {
      const list = [...(s.swipes[actor.id] ?? [])]
      if (list.length) list[list.length - 1] = { ...list[list.length - 1], because: b }
      return { swipes: { ...s.swipes, [actor.id]: list } }
    })
    // the answer narrows the swipe to one part of the card, so the line is worked out again from that
    const last = actor.swipes[actor.swipes.length - 1]
    const before = actor.swipes.slice(0, -1)
    const effect = last ? effectLine(before, [...before, { ...last, because: b }], last.liked) : ''
    setFeedback(`Only ${phrase.toLowerCase()} counts for this one. ${effect}`.trim())
    setAsk(null)
  }
  const undo = () => {
    set((s) => ({ swipes: { ...s.swipes, [actor.id]: (s.swipes[actor.id] ?? []).slice(0, -1) } }))
    setEcho(null)
    setAsk(null)
    setMatch(null)
    setFeedback('Last swipe undone.')
  }

  // what Charles says after an answer, and the optional "what was it about" question: under the card, or in the list's bar
  const talk = (
    <>
      <p className="feedback" role="status">
        {echo && (
          <span className="echo-line">
            <HeartIcon size={14} />{echo.fans === 1 ? '1 friend' : `${echo.fans} friends`} liked {echo.name} too
          </span>
        )}
        <span>{feedback || (view === 'list' ? 'Like, skip or don\'t mind each place. Tap a place for details.' : 'Swipe right to like, left to skip.')}</span>
      </p>
      {ask && (
        <div className="why-ask" role="group" aria-labelledby="why-q">
          <p className="small muted" id="why-q">{ask.liked ? `What won you over at ${ask.name}?` : `What put you off at ${ask.name}?`}</p>
          <div className="chips">
            {WHY.map((w) => (
              <button key={w.id} className="chip why" onClick={() => because(w.id, w.phrase)}>{w.label}</button>
            ))}
          </div>
        </div>
      )}
    </>
  )
  const morePlace = restaurants.find((r) => r.id === moreId)

  return (
    <>
    <div className={view === 'cards' ? 'screen swipe-screen' : 'screen'} style={view === 'cards' ? { display: 'flex', flexDirection: 'column', overflow: 'hidden' } : undefined}>
      <header className="row between" style={{ marginBottom: 12, alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 10 }}>
          <div>
            <h1 className="title">{actor.id === 'me' ? 'Discover' : `Swiping as ${actor.name}`}</h1>
            {/* @hcai AMR-02 The header always shows how sure the app is, in words, next to the swipe count */}
            <div className="conf muted"><ConfidenceDots level={conf.level} />{conf.label} · {swipes(actor.swipes.length)}</div>
          </div>
          {/* @hcai DM-11 Swiping is optional: the same places can be answered in a plain list, with like, don't mind and skip as buttons on each row and the same learning */}
          {deck.length > 0 && (
            <div className="seg-sm" data-tour="view">
              <Segmented label="Show places as" value={view} onChange={(swipeView) => set({ swipeView })}
                options={[{ value: 'cards', label: 'Cards' }, { value: 'list', label: 'List' }]} />
            </div>
          )}
        </div>
        <button className="table-btn" data-tour="table" onClick={goToRanking} aria-label={`Your table of ${members.length}. See the group ranking`}>
          <GroupTable members={members} size={108} seat={26} />
          <span className="table-cap" aria-hidden="true">Group ranking</span>
          <AnimatePresence>
            {echo && (
              <motion.span key={echo.key} className="echo-badge" aria-hidden="true"
                initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 16 }}>
                <HeartIcon size={12} />{echo.fans}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </header>

      {current && view === 'list' ? (
        <>
          <div data-tour="deck"><SwipeList places={todo} from={hotel} onDecide={decideOn} onOpen={setMoreId} /></div>
          {/* stays in view while the rows move up: what the last answer changed, the why question, and Undo */}
          <div className="list-bar">
            {talk}
            <button className="btn slim" style={{ alignSelf: 'center' }} onClick={undo} disabled={mine.length === 0}><UndoIcon size={18} />Undo last answer</button>
          </div>
        </>
      ) : current ? (
        <>
          <div className="deck" data-tour="deck">
            {/* Charles looks in from the side with a short word, then goes again */}
            <AnimatePresence>
              {peek && (
                <motion.div key={peek.key} className="charles-peek" aria-hidden="true"
                  initial={{ x: 90, rotate: 12 }} animate={{ x: 0, rotate: -6 }} exit={{ x: 100, rotate: 12 }}
                  transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }}>
                  <span className="charles-shout small">{peek.text}</span>
                  <Charles size={64} />
                </motion.div>
              )}
            </AnimatePresence>
            {next && (
              <div className="swipe-card" style={{ transform: 'scale(0.95) translateY(10px)', boxShadow: 'none' }} aria-hidden="true">
                <img src={next.photos[0].src} alt="" />
              </div>
            )}
            <SwipeCard
              key={`${current.id}-${mine.length}`}
              ref={card}
              restaurant={current}
              distanceKm={distanceKm(hotel, current.location)}
              stay={hotel}
              others={others}
              onDecide={decide}
              onMore={() => setMoreId(current.id)}
            />
          </div>
          {talk}
          <div className="swipe-actions" data-tour="answers">
            {/* every button says in words what it does; the caption is part of the button, so it is also tappable */}
            <button className="swipe-act" onClick={undo} disabled={mine.length === 0} aria-label="Undo last swipe">
              <span className="round md"><UndoIcon size={22} /></span><span className="swipe-cap" aria-hidden="true">Undo</span>
            </button>
            <button className="swipe-act" onClick={() => card.current?.fling(false)} aria-label="Skip">
              <span className="round lg"><XIcon size={30} /></span><span className="swipe-cap" aria-hidden="true">Skip</span>
            </button>
            <span className="swipe-act">
              <button className="neutral-btn" onClick={() => card.current?.fling(null)}>Don't mind</button><span className="swipe-cap" aria-hidden="true" />
            </span>
            <button className="swipe-act" onClick={() => card.current?.fling(true)} aria-label="Like">
              <span className="round lg like"><HeartIcon size={30} /></span><span className="swipe-cap" aria-hidden="true">Like</span>
            </button>
            <span style={{ width: 48 }} aria-hidden="true" />
          </div>
        </>
      ) : deck.length > 0 ? (
        <div className="card stack" style={{ marginTop: 24 }}>
          <p className="h2">You have seen all {deck.length} places.</p>
          <p className="muted small">
            Your swipes are in the group ranking.
            {hidden > 0 && ` ${hidden} more places are left out because of a diet or allergy in your group.`}
          </p>
          <button className="btn primary" onClick={goToRanking}>See the group ranking</button>
          <button className="btn" onClick={undo} disabled={mine.length === 0}>Undo last swipe</button>
        </div>
      ) : (
        <div className="card stack" style={{ marginTop: 24 }}>
          <p className="strong">No places work for every diet and allergy in your group.</p>
          <p className="muted small">Change yours in Profile to see places again.</p>
        </div>
      )}
    </div>
    <AnimatePresence>
      {morePlace && (
        // on a card the answer flies the card away; in the list it answers that row
        <PlaceSheet restaurant={morePlace} distanceKm={distanceKm(hotel, morePlace.location)} hotelLabel={hotel.label}
          onClose={() => setMoreId(null)}
          onDecide={(liked) => { setMoreId(null); if (view === 'cards' && morePlace.id === current?.id) card.current?.fling(liked); else decideOn(morePlace, liked) }}
          onUnsure={() => { setMoreId(null); if (view === 'cards' && morePlace.id === current?.id) card.current?.fling(null); else decideOn(morePlace, null) }} />
      )}
    </AnimatePresence>
    <AnimatePresence>
      {match && (
        <TableMatchOverlay restaurant={match.restaurant} viewer={actor} members={members} match={match.match}
          onClose={() => setMatch(null)} onRanking={() => { setMatch(null); goToRanking() }} />
      )}
    </AnimatePresence>
    </>
  )
}
