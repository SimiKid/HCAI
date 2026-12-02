import { useEffect, useState, type CSSProperties } from 'react'
import type { ScreenId } from './beacon'
import { FINDINGS, PRINCIPLES, PRINCIPLE_NUMBER, ROLE_LABEL, SCREENS, rationaleFor, type Role, type ScreenRationale } from './rationale'
import './panel.css'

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

/** The screen picker and the rationale card. It follows the phone until another screen is picked. */
export function RationalePanel({ phone, onRestart }: { phone: ScreenId; onRestart: () => void }) {
  const [preview, setPreview] = useState<ScreenId | null>(null)
  useEffect(() => setPreview(null), [phone])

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
    <section className="side" aria-label="Design rationale">
      <nav className="picker" aria-label="Preview a screen">
        <div className="pk-group"><span className="pk-label">Setup</span>{SETUP.map(chip)}</div>
        <div className="pk-group">
          <span className="pk-label">App</span>
          {SCREENS.map((s) => s.id).filter((id) => !SETUP.includes(id)).map(chip)}
          <span className="pk-spacer" />
          {preview && <button className="pk-link" onClick={() => setPreview(null)}>Follow the phone</button>}
          <button className="pk-link" onClick={onRestart}>Restart demo</button>
        </div>
      </nav>
      <Rationale key={shown} r={rationaleFor(shown)} />
    </section>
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
