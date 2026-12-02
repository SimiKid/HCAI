import { useEffect } from 'react'

/**
 * Tells whoever shows the design rationale which screen is showing: the presentation page around the
 * app (an iframe on the same origin), or the rationale panel on the same page. With neither, every call does nothing.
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
let watcher: ((screen: ScreenId) => void) | null = null

// changes in one render (and StrictMode's double effects) are sent once, after they settle
function schedule() {
  if ((!embedded && !watcher) || queued) return
  queued = true
  queueMicrotask(() => {
    queued = false
    const screen = overlays[overlays.length - 1] ?? base
    if (!screen || screen === sent) return
    sent = screen
    if (embedded) window.parent.postMessage({ type: 'forkcast-screen', screen }, location.origin)
    else watcher?.(screen)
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

/** For a panel on the same page: called with the current screen now and on every change. */
export function watchScreen(cb: (screen: ScreenId) => void): () => void {
  watcher = cb
  sent = null
  schedule()
  return () => {
    if (watcher === cb) watcher = null
  }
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
