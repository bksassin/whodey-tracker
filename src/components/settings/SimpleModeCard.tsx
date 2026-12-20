import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { useSettings } from '@/store/settings'
import { Toggle } from './Toggle'

export const SIMPLE_MODE_LABEL = 'New to football'
export const SIMPLE_MODE_DESCRIPTION = 'Explains games, standings and football terms as you go.'

/** The "New to football" switch alone (Settings card and the Football 101 page). */
export function SimpleModeToggle() {
  const simpleMode = useSettings((s) => s.simpleMode)
  const set = useSettings((s) => s.set)
  return <Toggle label={SIMPLE_MODE_LABEL} description={SIMPLE_MODE_DESCRIPTION} checked={simpleMode} onChange={(v) => set({ simpleMode: v })} />
}

/** Settings: "New to football" mode plus a link to Football 101. */
export function SimpleModeCard() {
  const id = useId()
  return (
    <Card aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Football help
      </h2>
      <div className="mt-3">
        <SimpleModeToggle />
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-1">
        <li>During a game: who's winning and who has the ball, what each down means, and a short note on every play and penalty.</li>
        <li>Standings, schedule and odds: short notes on what the numbers mean, like seeds, magic numbers and betting lines.</li>
        <li>Anywhere in the app: tap a word with a dotted underline (like red zone or spread) to see what it means.</li>
      </ul>
      <Link to="/learn" className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
        Football 101: the basics in a few minutes <ChevronRight aria-hidden="true" className="size-4" />
      </Link>
    </Card>
  )
}
