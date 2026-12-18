import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { ExternalLink } from '@/components/ui/ExternalLink'
import keyDates from '@/data/key-dates.json'

interface KeyDate {
  id: string
  label: string
  announced: boolean
  date?: string
  start?: string
  end?: string
  location?: string
  notes?: string
  sourceUrl?: string
}

// Dates in the JSON are calendar days (YYYY-MM-DD); format them as such, without a zone shift.
const fmtDay = (d: string, withYear = false) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(
    new Date(`${d}T12:00:00Z`),
  )

function when(k: KeyDate): string | null {
  if (k.date) return fmtDay(k.date, true)
  if (k.start && k.end) return `${fmtDay(k.start)} – ${fmtDay(k.end, true)}`
  if (k.start) return fmtDay(k.start, true)
  return null
}

const lastDay = (k: KeyDate) => k.end ?? k.date ?? k.start ?? ''

export function KeyDatesTimeline({ limit = 8, today, className }: { limit?: number; today: string; className?: string }) {
  const all = (keyDates.dates as KeyDate[]).filter((k) => !k.announced || lastDay(k) >= today)
  const announced = all.filter((k) => k.announced && when(k)).sort((a, b) => (a.start ?? a.date ?? '').localeCompare(b.start ?? b.date ?? ''))
  const pending = all.filter((k) => !k.announced || !when(k))
  const shown = [...announced.slice(0, limit), ...pending]
  return (
    <Card className={className} aria-label="What's next">
      <h3 className="font-display text-lg font-bold uppercase tracking-wide">What's next</h3>
      <ol className="mt-3 border-l border-line">
        {shown.map((k) => {
          const w = k.announced ? when(k) : null
          return (
            <li key={k.id} className="relative pb-3 pl-4 last:pb-0">
              <span aria-hidden="true" className={w ? 'absolute top-1.5 -left-[5px] size-2.5 rounded-full bg-stripe' : 'absolute top-1.5 -left-[5px] size-2.5 rounded-full border border-ink-2 bg-bg-1'} />
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink-0">{k.label}</p>
                {w ? <Chip variant="info">Announced</Chip> : <Chip variant="tbd">Not announced</Chip>}
              </div>
              {w ? (
                <p className="mt-0.5 text-xs text-ink-1 tabular">
                  {w}
                  {k.location ? ` · ${k.location}` : ''}
                  {k.notes ? ` · ${k.notes}` : ''}
                  {k.sourceUrl ? (
                    <>
                      {' · '}
                      <ExternalLink href={k.sourceUrl} className="text-ink-1">
                        source
                      </ExternalLink>
                    </>
                  ) : null}
                </p>
              ) : null}
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-xs text-ink-2">Dates as of {keyDates.asOf}. Unannounced dates are never estimated.</p>
    </Card>
  )
}
