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
import type { State } from './state'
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
  // the last setup step lets the member choose where to land: the trip overview or the swipe deck
  const finishSetup = (to: Tab) => {
    setTab(to)
    set({ stage: 'app' })
  }
  useScreenBeacon(state.stage === 'app' ? TAB_SCREEN[tab] : SETUP_SCREEN[state.stage])
  if (state.stage === 'welcome') return <div className="phone"><Welcome /></div>
  // Charles introduces each part right before it: himself and the profile, then the trip, then swiping, ranking and booking
  if (state.stage === 'intro') return <div className="phone"><Intro key="me" part="me" /></div>
  if (state.stage === 'intro-trip') return <div className="phone"><Intro key="trip" part="trip" /></div>
  if (state.stage === 'intro-wishes') return <div className="phone"><Intro key="wishes" part="wishes" /></div>
  if (state.stage === 'intro-app') return <div className="phone"><Intro key="app" part="app" /></div>
  if (state.stage === 'profile') return <div className="phone"><ProfileSetup /></div>
  if (state.stage === 'trip') return <div className="phone"><TripEntry /></div>
  // one conversation for both: Charles asks where and when ('create'), then hands over the code and the invite ('invite')
  if (state.stage === 'create' || state.stage === 'invite') return <div className="phone"><CreateTrip /></div>
  if (state.stage === 'details') return <div className="phone"><TripDetails /></div>
  if (state.stage === 'ready') return <div className="phone"><ReadyStep onDone={finishSetup} /></div>
  return (
    <div className="phone">
      {tab === 'swipe' && <SwipeScreen goToRanking={() => setTab('ranking')} />}
      {tab === 'ranking' && <RankingScreen goToSwipe={() => setTab('swipe')} />}
      {tab === 'trip' && <TripScreen />}
      {tab === 'profile' && <ProfileScreen />}
      <TabBar tab={tab} onChange={setTab} />
    </div>
  )
}
