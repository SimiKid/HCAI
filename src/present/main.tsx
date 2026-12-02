import { StrictMode, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { isScreenId, type ScreenId } from './beacon'
import { FINDINGS, PRINCIPLES, PRINCIPLE_NUMBER, ROLE_LABEL, SCREENS, rationaleFor, type Role, type ScreenRationale } from './rationale'
import './present.css'

// the app's saved state, read only for the member's name and cleared by "Restart demo"
const APP_KEY = 'restaurant-tinder-v2'
const PHONE_W = 390
const PHONE_H = 844
const BEZEL = 12
const TITLE_H = 40

const ROLE_COLOR: Record<Role, string> = {
  organiser: 'var(--crimson)',
  late: 'var(--lav)',
  quiet: 'var(--good)',
  diet: 'var(--gold)',
  member: 'var(--ink-2)',
  restaurants: 'var(--blue)',
  chat: 'var(--ink)',
}

const SETUP: ScreenId[] = ['welcome', 'meet-charles', 'setup-profile', 'setup-trip', 'create-trip', 'details', 'ready']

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
  const [preview, setPreview] = useState<ScreenId | null>(null)
  const [name, setName] = useState(savedName)
  const scale = usePhoneScale()

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      if (e.data?.type !== 'forkcast-screen' || !isScreenId(e.data.screen)) return
      setPhone(e.data.screen)
      setPreview(null)
      setName(savedName())
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const hello = () => frame.current?.contentWindow?.postMessage({ type: 'forkcast-hello' }, location.origin)
  const restart = () => {
    try { localStorage.removeItem(APP_KEY) } catch { /* nothing saved */ }
    setName('')
    setPreview(null)
    frame.current?.contentWindow?.location.reload()
  }

  const shown = preview ?? phone
  const chip = (id: ScreenId) => {
    const r = rationaleFor(id)
    return (
      <button key={id} className="pk-chip" aria-pressed={shown === id} onClick={() => setPreview(id === phone ? null : id)}>
        {r.chip}
        {id === phone && <span className="pk-dot" title="On the phone now" aria-label="on the phone now" />}
      </button>
    )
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

      <section className="side" aria-label="Design rationale">
        <nav className="picker" aria-label="Preview a screen">
          <div className="pk-group"><span className="pk-label">Setup</span>{SETUP.map(chip)}</div>
          <div className="pk-group">
            <span className="pk-label">App</span>
            {SCREENS.map((s) => s.id).filter((id) => !SETUP.includes(id)).map(chip)}
            <span className="pk-spacer" />
            {preview && <button className="pk-link" onClick={() => setPreview(null)}>Follow the phone</button>}
            <button className="pk-link" onClick={restart}>Restart demo</button>
          </div>
        </nav>
        <Rationale key={shown} r={rationaleFor(shown)} />
      </section>
    </main>
  )
}

function Rationale({ r }: { r: ScreenRationale }) {
  const findings = (r.interviews ?? []).map((k) => FINDINGS[k])
  const sections = [...new Set(findings.map((f) => `§${f.section}`))]
  return (
    <article className="rat-card" aria-labelledby="rat-title">
      <div className="rat-body">
        <h1 className="rat-title" id="rat-title"><span>Design rationale ·</span> {r.title}</h1>

        <section aria-labelledby="rat-p">
          <h2 className="rat-h" id="rat-p">Principles</h2>
          <div className="rat-principles">
            {r.principles.map((p) => {
              const def = PRINCIPLES[p.id]
              return (
                <div className="rat-p" key={p.id}>
                  <p className="rat-p-name">P{PRINCIPLE_NUMBER[p.id]} · {def.name}</p>
                  <p className="rat-id">{def.id}</p>
                  <p className="rat-how">{p.how}</p>
                  <div className="rat-grounded">
                    <p className="rat-g-label">Grounded in:</p>
                    <ul>
                      {def.sources.map((s) => <li key={s.cite}><strong>{s.cite}</strong> {s.says}</li>)}
                    </ul>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {findings.length > 0 && (
          <section aria-labelledby="rat-i">
            <h2 className="rat-h" id="rat-i">From our interviews (task analysis {sections.join(', ')})</h2>
            <div className="rat-notes">
              {findings.map((f, i) => (
                <div key={f.text} className={i % 2 ? 'rat-note lav' : 'rat-note'}>
                  <p className="rat-note-ids">{f.ids.map((id) => `[${id}]`).join(' ')} · §{f.section}</p>
                  <p>{f.text}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="rat-s">
          <h2 className="rat-h" id="rat-s">Stakeholders</h2>
          <ul className="rat-stake">
            {r.stakeholders.map((s) => (
              <li key={s.who} style={{ '--bar': ROLE_COLOR[s.who] } as CSSProperties}>
                <strong>{ROLE_LABEL[s.who]}</strong>
                <span>{s.line}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Present />
  </StrictMode>,
)
