import { useCallback } from 'react'
import { Button, Sheet } from '@/components/ui'
import { PRIMARY_NAV, type NavItem } from '@/components/layout/nav'
import { TeamMark } from '@/components/ui/TeamMark'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useHowToSheet } from '@/store/ui'

const WHAT: Partial<Record<NavItem['to'], string>> = {
  '/': 'Next game, TV and playoff chances',
  '/schedule': 'Every game and result this season',
  '/game-center': 'Live score and every play on game day',
  '/standings': 'Your division and the playoff picture',
  '/more': 'Roster, Football 101, alerts and Settings',
}

/** How to change teams, and what each tab is for. In the first-open welcome and under More. */
export function HowTo() {
  const { team } = useMyTeam()
  return (
    <>
      <div className="flex items-center gap-3 rounded-card border border-stripe/50 bg-bg-1 p-3">
        <TeamMark abbr={team.abbr} size="md" />
        <p className="min-w-0 text-sm text-ink-1">
          <span className="block font-semibold text-ink-0">Want to follow another team?</span>
          More › Settings › Change team
        </p>
      </div>
      <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-bg-1">
        {PRIMARY_NAV.map(({ to, label, Icon }) => (
          <li key={to} className="flex items-center gap-3 px-3 py-2">
            <Icon aria-hidden="true" className="size-5 shrink-0 text-stripe" />
            <p className="min-w-0 text-sm text-ink-1">
              <span className="block font-semibold text-ink-0">{label}</span>
              {WHAT[to]}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}

/** The same how-to, opened from More. */
export default function HowToSheet() {
  const open = useHowToSheet((s) => s.open)
  const hide = useHowToSheet((s) => s.hide)
  const close = useCallback(() => hide(), [hide])
  const { team } = useMyTeam()
  return (
    <Sheet open={open} onClose={close} title="How it works" description={`You're following the ${team.name}.`}>
      <HowTo />
      <Button block className="mt-4" onClick={close}>
        Got it
      </Button>
    </Sheet>
  )
}
