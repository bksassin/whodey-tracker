import { Link } from '@tanstack/react-router'
import { APP_NAME, DATA_ATTRIBUTION, UNOFFICIAL_NOTICE } from '@/lib/config'
import { cn } from '@/lib/cn'
import { ExternalLink } from '@/components/ui/ExternalLink'

export function UnofficialFooter({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <footer className={cn('border-t border-line pt-4 text-xs leading-relaxed text-ink-2', className)}>
      <p className="text-ink-1">{UNOFFICIAL_NOTICE}</p>
      {compact ? (
        <p className="mt-2">
          Data: {DATA_ATTRIBUTION.map((a) => a.name).join(', ')}.{' '}
          <Link to="/more" hash="sources" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink-0">
            Sources &amp; licenses
          </Link>
        </p>
      ) : (
        <ul className="mt-2 flex flex-wrap items-center gap-x-3">
          <li>Data:</li>
          {DATA_ATTRIBUTION.map((a) => (
            <li key={a.name}>
              <ExternalLink href={a.url} showIcon={false} className="min-h-11 text-ink-2">
                {a.name}
              </ExternalLink>
              {a.license ? <span> ({a.license})</span> : null}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2">
        {APP_NAME} · free and ad-free ·{' '}
        <Link to="/more" hash="about" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink-0">
          About
        </Link>
      </p>
    </footer>
  )
}
