import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../store'
import { Charles } from '../components/Charles'
import { BackButton } from '../components/Bits'
import { CardsIcon, GroupIcon, ListIcon, UserIcon } from '../components/Icons'
import '../styles/setup.css'

interface Page {
  /** Where in the app this happens, shown as a small tag. */
  where?: { label: string; Icon: typeof CardsIcon }
  title: string
  /** What Charles says, in short sentences. */
  says: string[]
}

// @hcai AMR-01 Before any data is asked for, Charles says in plain words what the AI does at each step: what it learns from, what it does with it, and that it only suggests
const PAGES: Page[] = [
  {
    title: 'Meet Charles, your personal AI butler for finding and booking the right restaurants',
    says: ['Good evening! Let me show you how I work.', 'It takes one minute.'],
  },
  {
    where: { label: 'Profile', Icon: UserIcon },
    title: 'First, tell me about you',
    says: ['Make your profile with your diet and allergies.', "I will never suggest a place you can't eat at."],
  },
  {
    where: { label: 'Our trip', Icon: GroupIcon },
    title: 'Then, start or join a trip',
    says: ['Travel with friends, or plan it yourself.', 'Add what you wish for on this trip, like paella or a cosy place.', 'Only you and I see your wishes.'],
  },
  {
    where: { label: 'Swipe', Icon: CardsIcon },
    title: 'Swipe, and I learn your taste',
    says: ['I show you restaurants. You like them, skip them, or say you don\'t mind.', 'With every swipe I know your taste a little better.'],
  },
  {
    where: { label: 'Restaurants', Icon: ListIcon },
    title: 'I bring your group together',
    says: ['I combine the taste of everyone in your group.', 'Then I rank the restaurants that fit you all.', 'Everyone counts the same.'],
  },
  {
    where: { label: 'Restaurants', Icon: ListIcon },
    title: 'You decide, I help you book',
    says: ['I only suggest. I can be wrong, so I always tell you why.', 'You can overrule me at any time.', 'Found your place? Book the table right here.'],
  },
]

/** After "Get started": Charles, the AI butler, explains the app step by step. One idea per page, Charles on every page. */
export function Intro() {
  const { set } = useStore()
  const [i, setI] = useState(0)
  const page = PAGES[i]
  const last = i === PAGES.length - 1
  const done = () => set({ stage: 'profile' })
  return (
    <div className="screen-form intro">
      <div className="screen intro-screen">
        <div className="row between">
          <BackButton onClick={() => (i === 0 ? set({ stage: 'welcome' }) : setI(i - 1))} />
          {!last && <button type="button" className="link" onClick={done}>Skip</button>}
        </div>

        <div className="intro-body">
          <div className="intro-charles"><Charles size={140} /></div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={i} className="intro-page"
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}>
              {page.where && <p className="intro-where"><page.where.Icon size={14} />{page.where.label}</p>}
              <h1 className={i === 0 ? 'intro-title first' : 'intro-title'}>{page.title}</h1>
              {/* what Charles says: a speech bubble with its tail towards him */}
              <div className="intro-bubble">
                {page.says.map((s) => <p key={s}>{s}</p>)}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="screen-foot stack" style={{ gap: 12 }}>
        <div className="intro-dots" role="img" aria-label={`Step ${i + 1} of ${PAGES.length}`}>
          {PAGES.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}
        </div>
        <button className="btn primary" onClick={() => (last ? done() : setI(i + 1))}>{last ? 'Create my profile' : 'Next'}</button>
      </div>
    </div>
  )
}
