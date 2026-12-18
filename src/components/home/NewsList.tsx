import { Card } from '@/components/ui/Card'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { useNews } from '@/hooks/queries'
import { fmtAgo } from '@/lib/time'
import { useSettings } from '@/store/settings'
import type { NewsItem } from '@/lib/types'
import { useState } from 'react'

const SOURCE: Record<string, string> = { 'bengals.com': 'Bengals.com', espn: 'ESPN' }

/** Feed thumbnail, hotlinked from the publisher. Fixed 16:9 slot so the list never jumps; hidden on load error. */
function Thumb({ item }: { item: NewsItem }) {
  const [failed, setFailed] = useState(false)
  const img = item.image
  if (!img || failed) return null
  return (
    <img
      src={img.url}
      alt=""
      width={112}
      height={63}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer-when-downgrade"
      title={img.credit ? `Photo: ${img.credit}` : undefined}
      onError={() => setFailed(true)}
      className="aspect-video w-24 shrink-0 rounded-md bg-bg-2 object-cover sm:w-28"
    />
  )
}

export function NewsList({ limit = 6, className }: { limit?: number; className?: string }) {
  const q = useNews()
  const showImages = useSettings((s) => s.showNewsImages && !s.reducedData)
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
            <li key={n.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <ExternalLink href={n.url} className="min-h-11 text-sm leading-snug font-semibold no-underline hover:underline">
                  {n.title}
                </ExternalLink>
                <p className="mt-1 text-xs text-ink-2">
                  {SOURCE[n.source] ?? n.source} · <time dateTime={n.publishedAt}>{fmtAgo(n.publishedAt)}</time>
                </p>
              </div>
              {showImages ? <Thumb item={n} /> : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
