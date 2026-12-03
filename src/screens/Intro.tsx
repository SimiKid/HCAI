import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../store'
import type { State } from '../state'
import { TRIP_CITY } from '../data/local'
import { Charles } from '../components/Charles'
import { BackButton, StepBar } from '../components/Bits'
import { CardsIcon, GroupIcon, ListIcon, UserIcon } from '../components/Icons'
import '../styles/setup.css'

interface Page {
  /** Where in the app this happens, shown as a small tag. */
  where?: { label: string; Icon: typeof CardsIcon }
  title: string
  /** A short exclamation right at his head ("Perfect!"). Not part of the explanation below. {name} is the member's first name, with its comma. */
  shout?: string
  /** Charles first acknowledges what you just told him. */
  ack?: string
  /** What Charles says, in short sentences. */
  says: string[]
}

// @hcai AMR-01 Before any data is asked for, Charles says in plain words what the AI does at each step: what it learns from, what it does with it, and that it only suggests; right after joining or starting a trip he says who sets what and how everyone's private wishes become one list
const PAGES: Page[] = [
  {
    title: 'Meet Charles, your personal AI butler for finding and booking the right restaurants',
    shout: 'Good evening!',
    says: ['Let me show you how I work.', "I'll guide you step by step."],
  },
  {
    where: { label: 'Profile', Icon: UserIcon },
    title: 'First, tell me about you',
    says: ['Make your profile with your diet and allergies.', "I will never suggest a place you can't eat at."],
  },
  {
    where: { label: 'Our trip', Icon: GroupIcon },
    title: 'Then, start or join a trip',
    shout: 'Nice to meet you{name}!',
    ack: 'Thank you for telling me about you. Now to the next point!',
    says: ['Travel with friends, or plan it yourself.', 'Join with an invite or a trip code, or start a new trip.'],
  },
  {
    where: { label: 'Swipe', Icon: CardsIcon },
    shout: 'Perfect!',
    ack: 'I have noted your wishes. Now to the next point!',
    title: 'Swipe, and I learn your taste',
    says: ['I show you restaurants. You like them, skip them, or say you don\'t mind.', 'With every swipe I know your taste a little better.'],
  },
  {
    where: { label: 'Restaurants', Icon: ListIcon },
    shout: 'Marvellous!',
    title: 'I bring your group together',
    says: ['I combine the taste of everyone in your group.', 'Then I rank the restaurants that fit you all.', 'Everyone counts the same.'],
  },
  {
    where: { label: 'Restaurants', Icon: ListIcon },
    shout: 'Voilà!',
    title: 'You decide, I help you book',
    says: ['I suggest, and you can overrule me at any time.', "Found your place? Then I'll book it for you."],
  },
]

type Stage = State['stage']
/** The three parts of the intro: which pages, where Back leaves to, where it ends, and the last button. */
// once you are on a trip, Charles is back to ask what you wish for there
const WISHES: Page = {
  where: { label: 'Our trip', Icon: GroupIcon },
  shout: 'Splendid!',
  title: `Ahh, we're going to ${TRIP_CITY}!`,
  says: [
    'Wonderful choice. I know some lovely places there.',
    'How it works: whoever starts the trip sets the stay and the dates. Everyone tells me their own wishes, privately. I combine them into one list for the group, and allergies always come first.',
    'Do you have any wishes for this trip? Paella, a cosy place, a budget?',
    'Tell me on the next page. It stays between you and me.',
  ],
}

const PARTS: Record<'me' | 'trip' | 'wishes' | 'app', { pages: Page[]; back: Stage | 'trip-or-invite'; next: Stage; go: string; step: number }> = {
  me: { pages: PAGES.slice(0, 2), back: 'welcome', next: 'profile', go: 'Create my profile', step: 1 },
  trip: { pages: PAGES.slice(2, 3), back: 'profile', next: 'trip', go: 'Set up my trip', step: 2 },
  wishes: { pages: [WISHES], back: 'trip-or-invite', next: 'details', go: 'Tell Charles my wishes', step: 3 },
  app: { pages: PAGES.slice(3), back: 'details', next: 'ready', go: "Let's go", step: 4 },
}

/**
 * Charles, the AI butler, explains the app step by step, each part right before the screen it is about:
 * himself and the profile, then the trip, then swiping, the group ranking and booking. One idea per page.
 */
export function Intro({ part }: { part: keyof typeof PARTS }) {
  const { state, set } = useStore()
  const { pages, back: backTo, next, go, step } = PARTS[part]
  // whoever started the trip came from the invite step, a joiner from the trip step
  const back: Stage = backTo === 'trip-or-invite' ? (state.trip.role === 'owner' ? 'invite' : 'trip') : backTo
  const [i, setI] = useState(0)
  const page = pages[i]
  const last = i === pages.length - 1
  const first = part === 'me' && i === 0
  const done = () => set({ stage: next })
  // he greets by first name once he knows it; a very long one would not fit the little bubble at his head
  const firstName = state.name.trim().split(/\s+/)[0] ?? ''
  const shout = page.shout?.replace('{name}', firstName && firstName.length <= 9 ? `, ${firstName}` : '')
  return (
    <div className="screen-form intro">
      <div className="screen intro-screen">
        {/* the same step bar and line as the form screens, so Charles and the forms read as one flow of four steps */}
        <div className="stack" style={{ gap: 8 }}>
          <div className="row between">
            <BackButton onClick={() => (i === 0 ? set({ stage: back }) : setI(i - 1))} />
            {!last && <button type="button" className="link" onClick={done}>Skip</button>}
          </div>
          <StepBar step={step} />
          <p className="eyebrow">Step {step} of 4</p>
        </div>

        <div className="intro-body">
          {/* Charles on his stage, with a name tag, so it is always clear who is talking */}
          <div className="intro-stage">
            <span className="intro-ring" aria-hidden="true" />
            {/* shares its layout id with the small window on the form screens, so he flies there and back */}
            <motion.div className="intro-charles-wrap" layoutId="charles" transition={{ type: 'spring', bounce: 0.15, duration: 0.55 }}>
              <div className="intro-charles"><Charles size={150} /></div>
            </motion.div>
            {/* a short exclamation right at his head, apart from what he explains below */}
            <AnimatePresence mode="wait">
              {shout && (
                <motion.span key={shout} className="charles-shout" initial={{ opacity: 0, scale: 0.4, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 4 }}
                  exit={{ opacity: 0, scale: 0.6 }} transition={{ type: 'spring', bounce: 0.45, duration: 0.5, delay: 0.1 }}>
                  {shout}
                </motion.span>
              )}
            </AnimatePresence>
            <p className="intro-name">Charles <span>your AI butler</span></p>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={i} className="intro-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              {page.where && <p className="intro-where"><page.where.Icon size={14} />{page.where.label}</p>}
              <h1 className={first ? 'intro-title first' : 'intro-title'}>{page.title}</h1>
              {/* what Charles says: one bubble per sentence, popping in one after another from his side */}
              <div className="intro-bubbles">
                {[...(page.ack ? [page.ack] : []), ...page.says].map((line, n) => (
                  <motion.p key={line} className={n === 0 ? 'intro-bubble tail' : 'intro-bubble'}
                    initial={{ opacity: 0, scale: 0.85, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: 'spring', bounce: 0.25, duration: 0.45, delay: 0.15 + n * 0.35 }}>
                    {line}
                  </motion.p>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="screen-foot stack" style={{ gap: 12 }}>
        <button className="btn primary" onClick={() => (last ? done() : setI(i + 1))}>{last ? go : 'Next'}</button>
      </div>
    </div>
  )
}
