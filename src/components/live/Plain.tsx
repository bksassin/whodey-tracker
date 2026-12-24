// "New to football" pieces for the live game. Each renders nothing when the mode is off.
import { Chip, type ChipVariant } from '@/components/ui/Chip'
import { Term, TermText } from '@/components/ui/Term'
import { cn } from '@/lib/cn'
import { liveStatusSentence, plainPlay, type PlainPlay, type PlayInput, type PlayTone } from '@/lib/plain'
import type { LiveGame, TeamRef } from '@/lib/types'
import { useSimpleMode } from '@/store/settings'
import { useMyTeamId } from '@/hooks/useMyTeam'

/** Phrases in plain sentences that get a tap-to-explain term. */
export const PLAIN_TERMS = {
  'red zone': 'red-zone',
  'end zone': 'end-zone',
  'fresh set of downs': 'first-down',
  halftime: 'halftime',
  overtime: 'overtime',
  'field goal': 'field-goal',
  punt: 'punt',
} as const

/** "Bengals lead by 7 in the 3rd quarter and have the ball." under the scoreboard (in-game and final). */
export function LiveStatusLine({ live, className }: { live: LiveGame; className?: string }) {
  const simple = useSimpleMode()
  const teamId = useMyTeamId()
  if (!simple) return null
  const text = liveStatusSentence(live, teamId)
  if (!text) return null
  return (
    <p className={cn('text-base font-semibold text-ink-0', className)}>
      <TermText text={text} terms={PLAIN_TERMS} />
    </p>
  )
}

const TONE: Record<PlayTone, { variant: ChipVariant; className?: string }> = {
  score: { variant: 'info', className: 'border-stripe/50 text-stripe' },
  turnover: { variant: 'info', className: 'border-ink-1/50 text-ink-0' },
  flag: { variant: 'tie' },
  info: { variant: 'info' },
}

export function PlainTag({ tag }: { tag: PlainPlay }) {
  const tone = TONE[tag.tone]
  const label = `${tag.label}${tag.points ? ` ${tag.points}` : ''}`
  return (
    <Chip variant={tone.variant} className={cn('h-5 px-2 text-[10px]', tone.className)}>
      {tag.term ? <Term id={tag.term}>{label}</Term> : label}
    </Chip>
  )
}

/** Plain tag + one sentence for a play; ESPN's own text stays next to it. Null for routine plays. */
export function PlainPlayLine({ play, teams, className }: { play: PlayInput; teams: TeamRef[]; className?: string }) {
  const simple = useSimpleMode()
  if (!simple) return null
  const tag = plainPlay(play, { teams })
  if (!tag) return null
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-1', className)}>
      <PlainTag tag={tag} />
      <span>{tag.line}</span>
    </p>
  )
}
