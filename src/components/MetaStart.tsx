import { Charles } from './Charles'

/**
 * Prototype only, not part of the app: on every page load, whoever tries the prototype chooses whether Charles's
 * first-time tour and hints show, as for a new user, or stay away, as for someone who has used the app before.
 * The setup steps with Charles are not affected either way.
 */
export function MetaStart({ onChoose }: { onChoose: (tour: boolean) => void }) {
  return (
    <div className="meta-start" role="dialog" aria-modal="true" aria-labelledby="meta-h">
      <div className="meta-card stack">
        <span className="meta-tag">Prototype setting · not part of the app</span>
        <span className="meta-face"><Charles size={64} still /></span>
        <h2 className="h2" id="meta-h">First time here, or coming back?</h2>
        <p className="small">
          In the real app, Charles shows each tab's main controls once, on your first visit, and never again. Here you
          choose each time the page loads.
        </p>
        <div className="stack" style={{ gap: 8 }}>
          <button type="button" className="btn primary" autoFocus onClick={() => onChoose(true)}>Show the first-time tour</button>
          <button type="button" className="btn" onClick={() => onChoose(false)}>Skip it, like a returning user</button>
        </div>
        <p className="tiny muted">The setup with Charles always shows. Profile can replay the tour later.</p>
      </div>
    </div>
  )
}
