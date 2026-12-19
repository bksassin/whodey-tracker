import { Link } from '@tanstack/react-router'
import { APP_NAME, DATA_ATTRIBUTION, UNOFFICIAL_NOTICE } from '@/lib/config'
import { cn } from '@/lib/cn'

/** Short footer: the unofficial notice, one line of source names, and links to the full list. */
export function UnofficialFooter({ className }: { compact?: boolean; className?: string }) {
  // One name per source family ("ESPN (DraftKings)" folds into "ESPN"); licences live on More > Sources.
  const names = [...new Set(DATA_ATTRIBUTION.map((a) => a.name.replace(/\s*\(.*\)$/, '').split(' / ')[0]!))]
  const link = 'underline underline-offset-4 hover:text-ink-0'
  return (
    <footer className={cn('border-t border-line pt-3 text-xs leading-relaxed text-ink-2', className)}>
      <p className="text-ink-1">{UNOFFICIAL_NOTICE}</p>
      <p className="mt-1">
        Data: {names.join(', ')} ·{' '}
        <Link to="/more" hash="sources" className={link}>
          Sources &amp; licenses
        </Link>{' '}
        · {APP_NAME} ·{' '}
        <Link to="/more" hash="about" className={link}>
          About
        </Link>
      </p>
    </footer>
  )
}
