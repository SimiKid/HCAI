import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Charles } from './Charles'
import type { Tab } from './TabBar'

interface Step {
  /** The `data-tour` value of the element Charles points at. A step whose element is not on screen is left out. */
  target: string
  text: string
}

// @hcai ERR-01 On the first visit to each tab Charles points at its main controls once and says what each does before it is used; Next and Skip keep the pace with the person
const STEPS: Record<Tab, Step[]> = {
  swipe: [
    { target: 'deck', text: "One place at a time. Swipe right if you'd go, left if not. Details tells you more." },
    { target: 'answers', text: '"Don\'t mind" is a fine answer too. Undo takes back your last one.' },
    { target: 'view', text: 'Rather read a list? Switch to List: same places, same answers.' },
    { target: 'table', text: "This is your table. Tap it to see what the group's ranking looks like." },
  ],
  ranking: [
    { target: 'say', text: 'I say in one line what this list is. Switch between the group, just you, or all places.' },
    { target: 'where', text: 'Out in town? Change where you are and how far you want to walk.' },
    { target: 'who', text: 'Tap a seat to leave someone out of the ranking for now.' },
    { target: 'list', text: "Tap a place to see why it's here and to book a table." },
  ],
  trip: [
    { target: 'wishes', text: 'Your wishes for this trip. Only you see them. Each one is a Prefer or a Must, your call.' },
    { target: 'people', text: "Everyone on the trip, and how far they've got with swiping." },
    { target: 'invite', text: 'Bring more friends with the trip code or the link.' },
  ],
  profile: [
    { target: 'you', text: 'Your diet and allergies. Tap Edit to make a diet a Must or a Prefer.' },
    { target: 'taste', text: 'What I think you like, from your swipes. Remove anything that is wrong.' },
    { target: 'again', text: 'Want this tour again? It waits here.' },
  ],
}

interface Box { top: number; left: number; width: number; height: number }

/**
 * Charles's first-visit tour of one tab: the page dims, the control he talks about stays lit, and his bubble sits
 * next to it with Next and Skip. It ends on the last step or on Skip, and then never comes back for that tab.
 */
export function Tour({ tab, onDone }: { tab: Tab; onDone: () => void }) {
  const [steps, setSteps] = useState<Step[] | null>(null)
  const [i, setI] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  // the screen draws first, so look for the targets a moment later and keep only the ones that are there
  useEffect(() => {
    const t = setTimeout(() => {
      const here = STEPS[tab].filter((s) => document.querySelector(`[data-tour="${s.target}"]`))
      if (here.length === 0) onDone()
      else setSteps(here)
    }, 120)
    return () => clearTimeout(t)
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = steps?.[i]
  const measure = useCallback(() => {
    const el = step && document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
    const frame = layer.current?.parentElement
    if (!el || !frame) return setBox(null)
    const r = el.getBoundingClientRect()
    const f = frame.getBoundingClientRect()
    const pad = 6
    // a target taller than the phone (a long list) is lit only as far as it is visible
    const top = Math.max(r.top - f.top - pad, 8)
    const bottom = Math.min(r.bottom - f.top + pad, f.height - 8)
    setBox({ top, left: Math.max(r.left - f.left - pad, 8), width: Math.min(r.width + pad * 2, f.width - 16), height: Math.max(bottom - top, 24) })
  }, [step])

  useLayoutEffect(() => {
    const el = step && document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center' })
    measure()
    // maps and photos can still move things a little after the jump
    const t = setTimeout(measure, 250)
    window.addEventListener('resize', measure)
    document.addEventListener('scroll', measure, true)
    next.current?.focus()
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); document.removeEventListener('scroll', measure, true) }
  }, [step, measure])

  if (!steps || !step) return <div className="tour" ref={layer} aria-hidden="true" />
  const last = i === steps.length - 1
  const H = layer.current?.parentElement?.clientHeight ?? 800
  // the bubble goes where there is more room; with little room on both sides it sits low, over the lit part
  const below = box ? H - (box.top + box.height) : 0
  const above = box ? box.top : 0
  const place: CSSProperties = !box ? { bottom: 96 }
    : Math.max(below, above) < 190 ? { bottom: 96 }
    : below >= above ? { top: box.top + box.height + 12 } : { bottom: H - box.top + 12 }

  return (
    <div className="tour" ref={layer} role="dialog" aria-modal="true" aria-label="Charles shows you around"
      onKeyDown={(e) => { if (e.key === 'Escape') onDone() }}>
      {box ? <div className="tour-hole" style={box} /> : <div className="tour-dim" />}
      <div className="tour-bubble" style={place}>
        <span className="tour-face"><Charles size={44} still /></span>
        <div className="stack" style={{ gap: 10 }}>
          <p aria-live="polite">{step.text}</p>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <span className="tiny muted grow">{i + 1} of {steps.length}</span>
            {!last && <button type="button" className="btn slim" onClick={onDone}>Skip tour</button>}
            <button type="button" ref={next} className="btn slim primary" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? 'Got it' : 'Next'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
