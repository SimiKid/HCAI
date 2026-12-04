import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import type { Restaurant } from './types'
import { restaurantSource } from './data/source'
import { StoreProvider, useStore } from './store'
import { TabBar, type Tab } from './components/TabBar'
import { Welcome } from './screens/Welcome'
import { Intro } from './screens/Intro'
import { ProfileSetup } from './screens/Profile'
import { ReadyStep, TripDetails, TripEntry } from './screens/JoinTrip'
import { CreateTrip } from './screens/CreateTrip'
import { SwipeScreen } from './screens/Swipe'
import { RankingScreen } from './screens/Ranking'
import { TripScreen } from './screens/Trip'
import { ProfileScreen } from './screens/Profile'
import { TOUR_TABS, type State } from './state'
import { Tour } from './components/Tour'
import { MetaStart } from './components/MetaStart'
import { useScreenBeacon, type ScreenId } from './present/beacon'
import './styles/dashboard-swipe.css'

// screen names for a presentation page: setup steps and tabs share some words, so setup gets its own
const SETUP_SCREEN: Record<Exclude<State['stage'], 'app'>, ScreenId> = {
  welcome: 'welcome', intro: 'meet-charles', profile: 'setup-profile', 'intro-trip': 'setup-trip', 'intro-wishes': 'details', 'intro-app': 'ready', trip: 'setup-trip', create: 'create-trip', invite: 'create-trip', details: 'details', ready: 'ready',
}
const TAB_SCREEN: Record<Tab, ScreenId> = { swipe: 'swipe', ranking: 'ranking', trip: 'our-trip', profile: 'profile' }

export function App() {
  const [restaurants, setRestaurants] = useState<Restaurant[] | null>(null)
  useEffect(() => {
    restaurantSource.list().then(setRestaurants)
  }, [])
  if (!restaurants) return <div className="phone" aria-busy="true" />
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider restaurants={restaurants}>
        <Shell />
      </StoreProvider>
    </MotionConfig>
  )
}

function Shell() {
  const { state, set } = useStore()
  const [tab, setTab] = useState<Tab>('swipe')
  // prototype only: asked on every page load, kept in memory, so a reload asks again
  const [metaAsked, setMetaAsked] = useState(false)
  const chooseTour = (tour: boolean) => {
    set(tour ? { tourSeen: [], seenRestaurantsTip: false } : { tourSeen: [...TOUR_TABS], seenRestaurantsTip: true })
    setMetaAsked(true)
  }
  const meta = !metaAsked && <MetaStart onChoose={chooseTour} />
  // the last setup step lets the member choose where to land: the trip overview or the swipe deck
  const finishSetup = (to: Tab) => {
    setTab(to)
    set({ stage: 'app' })
  }
  useScreenBeacon(state.stage === 'app' ? TAB_SCREEN[tab] : SETUP_SCREEN[state.stage])
  const page = <Stage tab={tab} setTab={setTab} finishSetup={finishSetup} />
  return (
    <div className="phone">
      {page}
      {state.stage === 'app' && metaAsked && !state.tourSeen.includes(tab) && (
        <Tour key={tab} tab={tab} onDone={() => set((s) => ({ tourSeen: [...new Set([...s.tourSeen, tab])] }))} />
      )}
      {meta}
    </div>
  )
}

function Stage({ tab, setTab, finishSetup }: { tab: Tab; setTab: (t: Tab) => void; finishSetup: (to: Tab) => void }) {
  const { state } = useStore()
  if (state.stage === 'welcome') return <Welcome />
  // Charles introduces each part right before it: himself and the profile, then the trip, then swiping, ranking and booking
  if (state.stage === 'intro') return <Intro key="me" part="me" />
  if (state.stage === 'intro-trip') return <Intro key="trip" part="trip" />
  if (state.stage === 'intro-wishes') return <Intro key="wishes" part="wishes" />
  if (state.stage === 'intro-app') return <Intro key="app" part="app" />
  if (state.stage === 'profile') return <ProfileSetup />
  if (state.stage === 'trip') return <TripEntry />
  // one conversation for both: Charles asks where and when ('create'), then hands over the code and the invite ('invite')
  if (state.stage === 'create' || state.stage === 'invite') return <CreateTrip />
  if (state.stage === 'details') return <TripDetails />
  if (state.stage === 'ready') return <ReadyStep onDone={finishSetup} />
  return (
    <>
      {tab === 'swipe' && <SwipeScreen goToRanking={() => setTab('ranking')} />}
      {tab === 'ranking' && <RankingScreen goToSwipe={() => setTab('swipe')} />}
      {tab === 'trip' && <TripScreen />}
      {tab === 'profile' && <ProfileScreen />}
      <TabBar tab={tab} onChange={setTab} />
    </>
  )
}
