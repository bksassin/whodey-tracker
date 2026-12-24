import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { needsPanelOutline, teamFill } from '@/lib/teamColors'
import { pickedTeamId } from '@/lib/teamIcon'
import { teamLogoUrl } from '@/lib/teamLogo'
import { teamById } from '@/lib/teams'
import { useSettings } from '@/store/settings'

export interface PageHeaderProps {
  title: string
  eyebrow?: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

const EDGE = 'polygon(34% 0, 100% 0, 100% 100%, 0 100%)'

/** The page title. With a team picked: a full-width band whose right end is cut in the team's color, with its logo. */
export function PageHeader({ title, eyebrow, description, actions, className }: PageHeaderProps) {
  const teamId = useSettings(pickedTeamId)
  const team = teamId ? teamById(teamId) : undefined
  const words = (
    <>
      {eyebrow ? <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">{eyebrow}</p> : null}
      <h1 className="font-display text-4xl leading-none font-black uppercase tracking-tight text-ink-0 sm:text-5xl">{title}</h1>
      {description ? <div className="mt-2 text-sm text-ink-1">{description}</div> : null}
    </>
  )
  if (!team) {
    return (
      <div className={cn('mb-5 flex flex-wrap items-end gap-3', className)}>
        <div className="min-w-0 flex-1">{words}</div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    )
  }
  const fill = teamFill(team.abbr)
  const logo = teamLogoUrl(team.abbr)
  return (
    <div className={cn('relative isolate -mx-4 -mt-4 mb-5 flex min-h-28 items-center overflow-hidden border-b border-line bg-bg-1 lg:mx-0 lg:mt-0 lg:rounded-card lg:border', className)}>
      <div className="min-w-0 flex-1 py-4 pl-4">
        {words}
        {actions ? <div className="mt-2 flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {/* Decorative: an accent line, a gap, then the team's color. The words stay on the dark side. */}
      <div aria-hidden="true" className="relative w-[32%] max-w-56 shrink-0 self-stretch">
        <span className="absolute inset-y-0 -left-3 right-3 bg-stripe" style={{ clipPath: EDGE }} />
        <span className="absolute inset-y-0 -left-1.5 right-0 bg-bg-1" style={{ clipPath: EDGE }} />
        <span className={cn('absolute inset-0', needsPanelOutline({ away: fill, home: fill }) && 'brightness-150')} style={{ backgroundColor: fill.bg, clipPath: EDGE }} />
        {logo ? (
          <span className="absolute top-1/2 right-3 flex size-[72px] -translate-y-1/2 items-center justify-center rounded-full bg-bg-0 ring-1 ring-white/10 sm:right-10">
            <img src={logo} alt="" width={168} height={168} decoding="sync" draggable={false} className="size-[74%] object-contain" />
          </span>
        ) : null}
      </div>
    </div>
  )
}
