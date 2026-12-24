import { useCallback, useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { TeamMark } from '@/components/ui/TeamMark'
import { TeamPicker } from '@/components/team/TeamPicker'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useSettings } from '@/store/settings'

/** Settings: the team the whole app follows, and a sheet to pick another. */
export function TeamCard() {
  const id = useId()
  const { team, divisionLabel } = useMyTeam()
  const set = useSettings((s) => s.set)
  const alertsOn = useSettings((s) => !!s.alertsEndpoint)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <Card aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Your team
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <TeamMark abbr={team.abbr} size="lg" />
        <p role="status" className="min-w-0 flex-1 basis-40">
          <span className="block font-semibold text-ink-0">{team.displayName}</span>
          <span className="block text-sm text-ink-1">{divisionLabel}</span>
        </p>
        <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog">
          Change team
        </Button>
      </div>
      <Sheet
        open={open}
        onClose={close}
        title="Pick your team"
        description={alertsOn ? 'The whole app follows it, and your game alerts move to it too.' : 'The whole app follows it: scores, schedule, standings, news and more.'}
      >
        {/* Built only while open: 32 badges are not needed on every visit to Settings. */}
        {open ? (
          <TeamPicker
            currentId={team.id}
            onPick={(t) => {
              set({ teamId: t.id })
              close()
            }}
          />
        ) : null}
      </Sheet>
    </Card>
  )
}
