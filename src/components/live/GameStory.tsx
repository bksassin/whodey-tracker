import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { gameStory, halftimeLine } from '@/lib/gameStory'
import { useMyTeamId } from '@/hooks/useMyTeam'

/** Two-sentence recap of a final (or one line at halftime), built from the score and scoring plays. */
export function GameStory({ live, className }: { live: LiveGame; className?: string }) {
  const teamId = useMyTeamId()
  const post = live.state === 'post'
  const text = post ? gameStory(live, teamId) : halftimeLine(live, teamId)
  if (!text) return null
  const title = post ? 'The story' : 'At the half'
  return (
    <Card className={className} aria-label={title}>
      <h3 className="font-display text-lg font-bold uppercase tracking-wide">{title}</h3>
      <p className="mt-2 text-base leading-relaxed text-ink-0">{text}</p>
    </Card>
  )
}
