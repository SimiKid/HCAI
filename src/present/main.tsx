import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { isScreenId, type ScreenId } from './beacon'
import { RationalePanel } from './Panel'
import './present.css'

// the app's saved state, read only for the member's name and cleared by "Restart demo"
const APP_KEY = 'restaurant-tinder-v2'
const PHONE_W = 390
const PHONE_H = 844
const BEZEL = 12
const TITLE_H = 40

function savedName(): string {
  try {
    const raw = localStorage.getItem(APP_KEY)
    const name: unknown = raw ? JSON.parse(raw)?.name : ''
    return typeof name === 'string' ? name.trim() : ''
  } catch {
    return ''
  }
}

/** Scales the phone so it fits the window: by height side by side, by width when stacked. */
function usePhoneScale(): number {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => {
      const w = PHONE_W + 2 * BEZEL
      const h = PHONE_H + 2 * BEZEL
      const s = window.innerWidth < 900
        ? (window.innerWidth - 32) / w
        : (window.innerHeight - 48 - TITLE_H) / h
      setScale(Math.max(0.4, Math.min(1, s)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return scale
}

function Present() {
  const frame = useRef<HTMLIFrameElement>(null)
  const [phone, setPhone] = useState<ScreenId>('welcome')
  const [name, setName] = useState(savedName)
  const scale = usePhoneScale()

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      if (e.data?.type !== 'forkcast-screen' || !isScreenId(e.data.screen)) return
      setPhone(e.data.screen)
      setName(savedName())
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const hello = () => frame.current?.contentWindow?.postMessage({ type: 'forkcast-hello' }, location.origin)
  const restart = () => {
    try { localStorage.removeItem(APP_KEY) } catch { /* nothing saved */ }
    setName('')
    frame.current?.contentWindow?.location.reload()
  }

  return (
    <main className="present">
      <section className="phone-col" aria-label="The app">
        <p className="phone-title">{name ? `${name}'s phone` : 'The phone'}</p>
        <div className="phone-box" style={{ width: (PHONE_W + 2 * BEZEL) * scale, height: (PHONE_H + 2 * BEZEL) * scale }}>
          <div className="phone-frame" style={{ transform: `scale(${scale})` }}>
            <iframe ref={frame} src="./" title="Charles app" width={PHONE_W} height={PHONE_H} onLoad={hello} />
          </div>
        </div>
      </section>
      <RationalePanel phone={phone} onRestart={restart} />
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Present />
  </StrictMode>,
)
