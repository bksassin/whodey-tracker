import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { StripeTexture } from '@/components/ui/StripeTexture'

export function HeroShell({ eyebrow, aside, label, children, seed = 11 }: { eyebrow: string; aside?: ReactNode; label: string; children: ReactNode; seed?: number }) {
  return (
    <Card variant="hero" aria-label={label}>
      <StripeTexture seed={seed} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">{eyebrow}</h2>
        {aside ? <div className="flex flex-wrap items-center gap-2">{aside}</div> : null}
      </div>
      {children}
    </Card>
  )
}

export function NetworkChips({ networks }: { networks: string[] }) {
  if (!networks.length) return <span className="text-sm text-ink-2">Network not announced yet</span>
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {networks.map((n) => (
        <span key={n} className="inline-flex h-6 items-center rounded-chip border border-line bg-bg-2 px-2.5 text-[11px] font-semibold tracking-wider text-ink-0 uppercase">
          {n}
        </span>
      ))}
    </span>
  )
}
