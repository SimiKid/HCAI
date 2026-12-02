import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

/** How a line pops into a conversation with Charles. */
export const pop = { initial: { opacity: 0, scale: 0.9, y: 6 }, animate: { opacity: 1, scale: 1, y: 0 }, transition: { type: 'spring' as const, bounce: 0.25, duration: 0.4 } }

/** One line from Charles, as a speech bubble. */
export const Says = ({ children }: { children: ReactNode }) => <motion.p className="chat-charles" {...pop}>{children}</motion.p>

/** What the member answered. A tap goes back to that question. */
export const Mine = ({ children, onEdit }: { children: ReactNode; onEdit?: () => void }) => (
  <motion.button type="button" className="chat-mine" {...pop} onClick={onEdit} disabled={!onEdit} aria-label={onEdit ? `Change: ${String(children)}` : undefined}>{children}</motion.button>
)

/** Charles is busy for a moment: his line ends in three dots. */
export const Dots = () => <span className="chat-dots" aria-hidden="true"><i /><i /><i /></span>
