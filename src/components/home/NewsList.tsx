import { Card } from '@/components/ui/Card'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { useNews } from '@/hooks/queries'
import { fmtAgo } from '@/lib/time'

const SOURCE: Record<string, string> = { 'bengals.com': 'Bengals.com', espn: 'ESPN' }

export function NewsList({ limit = 6, className }: { limit?: number; className?: string }) {
  const q = useNews()
  if (q.isPending) return <SkeletonBlock shape="row" count={3} label="Loading news" />
  if (!q.data) {
    return (
      <StatusBanner variant="error" action={{ label: 'Retry', onClick: () => void q.refetch() }}>
        Couldn't load news.
      </StatusBanner>
    )
  }
  const items = q.data.slice(0, limit)
  return (
    <Card className={className} aria-label="News" padded={false}>
      <h3 className="px-4 pt-4 font-display text-lg font-bold uppercase tracking-wide sm:px-5">News</h3>
      {items.length === 0 ? (
        <p className="px-4 pt-2 pb-4 text-sm text-ink-1 sm:px-5">No headlines right now.</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {items.map((n) => (
            <li key={n.id} className="px-4 py-3 sm:px-5">
              <ExternalLink href={n.url} className="min-h-11 text-sm leading-snug font-semibold no-underline hover:underline">
                {n.title}
              </ExternalLink>
              <p className="mt-1 text-xs text-ink-2">
                {SOURCE[n.source] ?? n.source} · <time dateTime={n.publishedAt}>{fmtAgo(n.publishedAt)}</time>
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
