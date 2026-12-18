import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'

export function WinProbability({ live, className }: { live: LiveGame; className?: string }) {
  const p = live.winProbabilityHome
  if (p == null) return null
  const home = Math.round(p * 1000) / 10
  const away = Math.round((100 - home) * 10) / 10
  return (
    <Card className={className} aria-label="Win probability">
      <h3 className="font-display text-lg font-bold uppercase tracking-wide">Win probability</h3>
      <div className="mt-3 flex items-baseline justify-between text-sm tabular">
        <span>
          <span className="font-semibold">{live.away.abbr}</span> <span className="text-ink-1">{away.toFixed(1)}%</span>
        </span>
        <span>
          <span className="text-ink-1">{home.toFixed(1)}%</span> <span className="font-semibold">{live.home.abbr}</span>
        </span>
      </div>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-bg-2" aria-hidden="true">
        <div className={live.away.abbr === 'CIN' ? 'bg-stripe' : 'bg-ink-2'} style={{ width: `${away}%` }} />
        <div className={live.home.abbr === 'CIN' ? 'bg-stripe' : 'bg-ink-2'} style={{ width: `${home}%` }} />
      </div>
      <p className="mt-2 text-xs text-ink-2">ESPN model estimate. Not a prediction from this app.</p>
    </Card>
  )
}
