import { useEffect } from 'react'

/**
 * Tells a presentation page which screen is showing, so it can show the matching design rationale.
 * Only active when the app runs inside an iframe on the same origin. Otherwise every call does nothing.
 */

export const SCREEN_IDS = [
  'welcome', 'meet-charles', 'setup-profile', 'setup-trip', 'create-trip', 'details', 'ready',
  'swipe', 'ranking', 'bill', 'booking', 'visit', 'our-trip', 'profile',
] as const
export type ScreenId = (typeof SCREEN_IDS)[number]

export const isScreenId = (x: unknown): x is ScreenId => typeof x === 'string' && (SCREEN_IDS as readonly string[]).includes(x)

const embedded = typeof window !== 'undefined' && window.parent !== window

let base: ScreenId | null = null
// sheets can sit on top of each other (the booking over the bill): the one opened last is the one that shows
const overlays: ScreenId[] = []
let sent: ScreenId | null = null
let queued = false

// changes in one render (and StrictMode's double effects) are sent once, after they settle
function schedule() {
  if (!embedded || queued) return
  queued = true
  queueMicrotask(() => {
    queued = false
    const screen = overlays[overlays.length - 1] ?? base
    if (!screen || screen === sent) return
    sent = screen
    window.parent.postMessage({ type: 'forkcast-screen', screen }, location.origin)
  })
}

// the page can ask again, for example when it loaded after the app
if (embedded) {
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== location.origin) return
    if (e.data?.type !== 'forkcast-hello') return
    sent = null
    schedule()
  })
}

/** The screen that fills the phone. */
export function useScreenBeacon(screen: ScreenId) {
  useEffect(() => {
    base = screen
    schedule()
  }, [screen])
}

/** A sheet on top of the screen, for as long as it is open. */
export function useOverlayBeacon(screen: ScreenId) {
  useEffect(() => {
    overlays.push(screen)
    schedule()
    return () => {
      const i = overlays.lastIndexOf(screen)
      if (i >= 0) overlays.splice(i, 1)
      schedule()
    }
  }, [screen])
}
