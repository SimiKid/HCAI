import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const NAVY = '#1F1E33'
const SKIN = '#F6B98A'
const CORAL = '#F0655A'

/**
 * Charles, the app's AI butler: bald head, side tufts, a grand moustache, bow tie and dark jacket on a mint circle.
 * Our own drawing. He is alive unless `still`: he sways, blinks, lifts his eyebrows and twitches his moustache.
 */
export function Charles({ size = 132, still }: { size?: number; still?: boolean }) {
  return (
    <span className={still ? 'charles still' : 'charles'} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs><clipPath id="charles-clip"><circle cx="60" cy="60" r="60" /></clipPath></defs>
        <circle cx="60" cy="60" r="60" fill="#C5E6D6" />
        <g clipPath="url(#charles-clip)">
          {/* jacket, shirt and bow tie */}
          <g className="charles-body">
            <path d="M18 122V101c0-10 6-15 15-18l15-5h24l15 5c9 3 15 8 15 18v21z" fill={NAVY} />
            <path d="M45 78h30L60 112z" fill="#fff" />
            <path d="M33 122v-18M87 122v-18" stroke="#fff" strokeWidth="1" opacity="0.7" />
            <rect x="53" y="62" width="14" height="18" rx="3" fill={SKIN} />
            <path d="M53 70c4 4 9 5 14 3v-5z" fill={CORAL} opacity="0.55" />
            <g className="charles-tie">
              <path d="M60 83l-10-5v10zM60 83l10-5v10z" fill={NAVY} />
              <rect x="58" y="80.500" width="4" height="5" rx="1.2" fill={NAVY} />
            </g>
          </g>
          {/* the head sways a little */}
          <g className="charles-head">
            <path d="M40 34c-6 0-7 10-4 20l6-3z" fill={NAVY} />
            <path d="M80 34c6 0 7 10 4 20l-6-3z" fill={NAVY} />
            <circle cx="38.5" cy="48" r="5" fill={SKIN} />
            <circle cx="81.5" cy="48" r="5" fill={SKIN} />
            <ellipse cx="60" cy="43" rx="21.5" ry="24.5" fill={SKIN} />
            <g className="charles-brows" stroke={NAVY} strokeWidth="2.2" strokeLinecap="round" fill="none">
              <path d="M47 36.500q4-2.600 8-1" />
              <path d="M65 35.500q4-1.600 8 1" />
            </g>
            <g className="charles-eyes" fill={NAVY}>
              <circle cx="51.5" cy="41.5" r="1.9" />
              <circle cx="68.5" cy="41.5" r="1.9" />
            </g>
            <ellipse cx="47.5" cy="47.5" rx="4" ry="2.4" fill={CORAL} opacity="0.8" />
            <ellipse cx="72.5" cy="47.5" rx="4" ry="2.4" fill={CORAL} opacity="0.8" />
            <path d="M60.500 39q-4 8-.5 10" stroke={CORAL} strokeWidth="1.6" strokeLinecap="round" fill="none" />
            <path d="M57 60.500q3 2.400 6 0" stroke={CORAL} strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <path className="charles-stache" fill={NAVY}
              d="M60 53c-4-5-11-4.500-14-.5-3 3-7 2.500-9-1 0 7 7 10.500 13 8.500 4-1 7-4 10-4s6 3 10 4c6 2 13-1.500 13-8.500-2 3.500-6 4-9 1-3-4-10-4.500-14 .5z" />
          </g>
        </g>
      </svg>
    </span>
  )
}

/**
 * Charles in a small round window in the top right corner of a form screen, in the Back row, so he is there while
 * you fill things in. It shares its layout id with the big Charles of the intro pages: going from one to the other,
 * he shrinks into this window or grows out of it instead of just appearing.
 */
export function CharlesFloat({ on, shouts = ['Noted!', 'Perfect!', 'Aaah, excellent!', 'Very good!'] }: {
  /** When this value changes (something was picked or added), Charles reacts with a short exclamation at his head. */
  on?: unknown
  shouts?: string[]
}) {
  const [shout, setShout] = useState<{ text: string; n: number } | null>(null)
  const first = useRef(true)
  const count = useRef(0)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const n = count.current++
    setShout({ text: shouts[n % shouts.length], n })
    const t = setTimeout(() => setShout(null), 1500)
    return () => clearTimeout(t)
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.span className="charles-float" layoutId="charles" role="img" aria-label="Charles, your AI butler, is with you"
      transition={{ type: 'spring', bounce: 0.15, duration: 0.55 }}>
      <span className="charles-float-in"><Charles size={44} /></span>
      <AnimatePresence>
        {shout && (
          <motion.span key={shout.n} className="charles-shout small" aria-hidden="true" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }} transition={{ type: 'spring', bounce: 0.45, duration: 0.4 }}>
            {shout.text}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  )
}
