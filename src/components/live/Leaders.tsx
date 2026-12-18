import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { teamAbbr } from './field'

export function Leaders({ live, className, title = 'Top performers' }: { live: LiveGame; className?: string; title?: string }) {
  const cats = Array.from(new Set(live.leaders.map((l) => l.category)))
  return (
    <Card className={className} aria-label={title}>
      <h3 className="font-display text-lg font-bold uppercase tracking-wide">{title}</h3>
      {cats.length === 0 ? (
        <p className="mt-2 text-sm text-ink-1">Leaders appear once the game starts.</p>
      ) : (
        <dl className="mt-2 divide-y divide-line">
          {cats.map((c) => {
            const items = live.leaders.filter((l) => l.category === c)
            return (
              <div key={c} className="py-2.5">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">{items[0]?.label ?? c}</dt>
                {items.map((l) => (
                  <dd key={l.teamId + l.name} className="mt-1 flex items-baseline gap-2 text-sm">
                    <span className="w-9 shrink-0 text-xs font-semibold text-ink-2">{teamAbbr(live, l.teamId)}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold text-ink-0">
                      {l.shortName}
                      {l.position ? <span className="ml-1 font-normal text-ink-2">{l.position}</span> : null}
                    </span>
                    <span className="shrink-0 text-right text-ink-1 tabular">{l.value}</span>
                  </dd>
                ))}
              </div>
            )
          })}
        </dl>
      )}
    </Card>
  )
}
