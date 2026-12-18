import { useEffect, useState } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { useOnline } from '@/components/layout/OfflineBanner'
import { fmtAgo } from '@/lib/time'

/**
 * Error / stale notices for a query. Offline itself is announced globally by the app shell,
 * so here we only explain what is being shown (cached copy) and offer a retry.
 */
export function QueryStatus<T>({ query, noun }: { query: UseQueryResult<T>; noun: string }) {
  const online = useOnline()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const hasData = query.data !== undefined
  const savedAgo = query.dataUpdatedAt ? fmtAgo(new Date(query.dataUpdatedAt).toISOString(), now) : null
  const retry = { label: 'Retry', onClick: () => void query.refetch() }

  if (query.isError && !hasData) {
    return (
      <StatusBanner variant="error" action={online ? retry : undefined} className="mb-4">
        Couldn't load the {noun}. {online ? 'Check your connection and try again.' : "You're offline."}
      </StatusBanner>
    )
  }
  if (!hasData) return null
  if (!online) {
    return (
      <StatusBanner variant="stale" className="mb-4">
        Showing the {noun} saved {savedAgo ?? 'earlier'}.
      </StatusBanner>
    )
  }
  if (query.isError) {
    return (
      <StatusBanner variant="stale" action={retry} className="mb-4">
        Couldn't refresh. Showing the {noun} saved {savedAgo ?? 'earlier'}.
      </StatusBanner>
    )
  }
  // Restored from the persisted cache and not yet refreshed in this session.
  if (query.isStale && !query.isFetchedAfterMount && query.isFetching) {
    return (
      <StatusBanner variant="stale" className="mb-4">
        Refreshing… showing the {noun} saved {savedAgo ?? 'earlier'}.
      </StatusBanner>
    )
  }
  return null
}
