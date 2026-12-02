import { useEffect, useState } from 'react'
import { watchScreen, type ScreenId } from './beacon'
import { RationalePanel } from './Panel'
import './dock.css'

const APP_KEY = 'restaurant-tinder-v2'

/**
 * On a laptop the design rationale sits behind one button next to the phone. Closed at first, so a tester
 * tries the app before reading our reasons. Opened, the phone moves to the left and the rationale follows it.
 */
export function Dock() {
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState<ScreenId>('welcome')

  useEffect(() => watchScreen(setPhone), [])
  useEffect(() => {
    document.documentElement.classList.toggle('rationale-open', open)
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const restart = () => {
    try { localStorage.removeItem(APP_KEY) } catch { /* nothing saved */ }
    location.reload()
  }

  return (
    <>
      <button className="dock-toggle" aria-expanded={open} aria-controls="rationale-dock" onClick={() => setOpen(!open)}>
        {open ? 'Close' : 'Design rationale'}
      </button>
      <aside className="dock" id="rationale-dock" inert={!open}>
        <div className="dock-inner">
          <RationalePanel phone={phone} onRestart={restart} />
        </div>
      </aside>
    </>
  )
}
