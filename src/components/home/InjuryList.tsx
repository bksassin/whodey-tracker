import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip, type ChipVariant } from '@/components/ui/Chip'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { useInjuries } from '@/hooks/queries'
import { useMyTeam } from '@/hooks/useMyTeam'

/** Chip color for an injury designation (also used by the Roster page). */
export const injuryChipVariant = (code: string | null, status: string): ChipVariant => {
  const c = (code ?? status).toUpperCase()
  if (c.startsWith('O') || c.startsWith('IR') || c.startsWith('INJURED')) return 'loss'
  if (c.startsWith('D') || c.startsWith('Q')) return 'tbd'
  return 'info'
}

export function InjuryList({ limit = 12, className }: { limit?: number; className?: string }) {
  const q = useInjuries()
  const { team } = useMyTeam()
  if (q.isPending) return <SkeletonBlock shape="row" count={2} label="Loading injury report" />
  if (!q.data) {
    return (
      <StatusBanner variant="error" action={{ label: 'Retry', onClick: () => void q.refetch() }}>
        Couldn't load the injury report.
      </StatusBanner>
    )
  }
  const items = q.data.slice(0, limit)
  return (
    <Card className={className} aria-label="Injury report" padded={false}>
      <div className="flex items-baseline justify-between px-4 pt-4 sm:px-5">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">Injury report</h3>
        <p className="text-xs text-ink-2">{team.name} · source ESPN</p>
      </div>
      {items.length === 0 ? (
        <p className="px-4 pt-2 pb-4 text-sm text-ink-1 sm:px-5">No players listed.</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {items.map((i) => (
            <li key={i.name + i.status} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {i.name}
                  {i.position ? <span className="ml-1.5 text-xs font-normal text-ink-2">{i.position}</span> : null}
                </p>
                {i.detail ? <p className="text-xs text-ink-2">{i.detail}</p> : null}
              </div>
              <Chip variant={injuryChipVariant(i.statusCode, i.status)}>{i.status}</Chip>
            </li>
          ))}
        </ul>
      )}
      {q.data.length > limit ? <p className="px-4 pb-1 text-xs text-ink-2 sm:px-5">+{q.data.length - limit} more</p> : null}
      <div className="border-t border-line px-4 sm:px-5">
        <Link to="/roster" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline">
          Full roster <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </Card>
  )
}
