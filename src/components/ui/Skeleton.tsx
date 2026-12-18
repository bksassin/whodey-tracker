import { cn } from '@/lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton-shimmer rounded-md', className)} />
}

export type SkeletonShape = 'hero' | 'row' | 'table'

/** Placeholder shapes matching real cards. Announces loading once via role=status. */
export function SkeletonBlock({ shape = 'row', count = 3, label = 'Loading' }: { shape?: SkeletonShape; count?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}…</span>
      {shape === 'hero' ? (
        <div className="rounded-card border border-line bg-bg-1 p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-9 w-3/4" />
          <Skeleton className="mt-3 h-4 w-1/2" />
          <div className="mt-6 flex gap-3">
            <Skeleton className="h-12 w-16" />
            <Skeleton className="h-12 w-16" />
            <Skeleton className="h-12 w-16" />
          </div>
        </div>
      ) : shape === 'table' ? (
        <div className="rounded-card border border-line bg-bg-1 p-4">
          <Skeleton className="mb-4 h-4 w-32" />
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className="flex items-center gap-3 py-2.5">
              <Skeleton className="size-8 rounded-lg" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-10" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-card border border-line bg-bg-1 p-4">
              <Skeleton className="size-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
              <Skeleton className="h-6 w-14" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
