import { useEffect } from 'react'

/**
 * Tells a presentation page which screen is showing, so it can show the matching design rationale.
 * Only active when the app runs inside an iframe on the same origin. Otherwise every call does nothing.
 */

export const SCREEN_IDS = [
  'welcome', 'setup-profile', 'setup-trip', 'invite', 'details', 'ready',
  'swipe', 'ranking', 'bill', 'our-trip', 'profile',
] as const
export type ScreenId = (typeof SCREEN_IDS)[number]

export const isScreenId = (x: unknown): x is ScreenId => typeof x === 'string' && (SCREEN_IDS as readonly string[]).includes(x)

const embedded = typeof window !== 'undefined' && window.parent !== window

let base: ScreenId | null = null
let overlay: ScreenId | null = null
let sent: ScreenId | null = null
let queued = false

// changes in one render (and StrictMode's double effects) are sent once, after they settle
function schedule() {
  if (!embedded || queued) return
  queued = true
  queueMicrotask(() => {
    queued = false
    const screen = overlay ?? base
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
    overlay = screen
    schedule()
    return () => {
      if (overlay === screen) overlay = null
      schedule()
    }
  }, [screen])
}
