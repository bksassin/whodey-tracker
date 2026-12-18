import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const RightRailContext = createContext<HTMLElement | null>(null)

/**
 * Render children into the desktop right rail (xl+). On smaller screens the rail is
 * hidden, so pages should also place essential content in the main column.
 */
export function RightRail({ children }: { children: ReactNode }) {
  const el = useContext(RightRailContext)
  return el ? createPortal(children, el) : null
}
