import { Link } from '@tanstack/react-router'
import { DEVELOPER, unofficialNotice } from '@/lib/config'
import { cn } from '@/lib/cn'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useSettings } from '@/store/settings'

/** Short footer: the unofficial notice, links to Sources, About and Privacy, and the developer credit. */
export function UnofficialFooter({ className }: { compact?: boolean; className?: string }) {
  const team = useMyTeam().team
  const picked = useSettings((s) => s.teamPicked)
  const link = 'press-fade underline underline-offset-4 hover:text-ink-0'
  return (
    <footer className={cn('border-t border-line pt-3 text-xs leading-relaxed text-ink-2', className)}>
      <p>
        {picked ? unofficialNotice(team.displayName) : 'Independent fan app. Not affiliated with the NFL or any team.'}{' '}
        <Link to="/more" hash="sources" className={link}>
          Sources
        </Link>{' '}
        ·{' '}
        <Link to="/more" hash="about" className={link}>
          About
        </Link>{' '}
        ·{' '}
        <Link to="/privacy" className={link}>
          Privacy
        </Link>{' '}
        · Made by{' '}
        <a href={DEVELOPER.url} target="_blank" rel="noopener noreferrer" className={link}>
          {DEVELOPER.name}
        </a>
      </p>
    </footer>
  )
}
