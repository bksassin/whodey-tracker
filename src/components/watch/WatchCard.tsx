import { Link } from '@tanstack/react-router'
import { Radio, Smartphone, Tv } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip, type ChipVariant } from '@/components/ui/Chip'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { KickoffLine } from '@/components/home/Kickoff'
import { cn } from '@/lib/cn'
import { resolveWatch, type WatchInfo, type WatchKind } from '@/lib/watch'
import type { Game } from '@/lib/types'
import { useSettings } from '@/store/settings'

export interface WatchCardProps {
  game: Game
  compact?: boolean
}

const KIND: Record<Exclude<WatchKind, 'unknown'>, { label: string; variant: ChipVariant }> = {
  confirmed_local: { label: 'Confirmed local', variant: 'win' },
  national: { label: 'National', variant: 'info' },
  regional_unconfirmed: { label: 'Regional — not confirmed', variant: 'tbd' },
  out_of_market: { label: 'Likely out of market', variant: 'info' },
}

function kindBadge(w: WatchInfo, hasMarket: boolean, hasTv: boolean): { label: string; variant: ChipVariant } {
  if (w.kind !== 'unknown') return KIND[w.kind]
  if (!hasMarket) return { label: 'Set your market', variant: 'tbd' }
  return { label: hasTv ? 'Check official listing' : 'Network not announced', variant: 'tbd' }
}

const URL_RE = /(https?:\/\/\S+)/

function Note({ text }: { text: string }) {
  const m = text.match(URL_RE)
  if (!m) return <>{text}</>
  const [before, after] = text.split(m[0])
  return (
    <>
      {before?.replace(/:\s*$/, '')}
      {': '}
      <ExternalLink href={m[0]}>map</ExternalLink>
      {after}
    </>
  )
}

export function WatchCard({ game, compact }: WatchCardProps) {
  const marketId = useSettings((s) => s.marketId)
  const marketConfidence = useSettings((s) => s.marketConfidence)
  const marketLabel = useSettings((s) => s.marketLabel)
  const w = resolveWatch(game, { marketId, marketConfidence })
  const hasTv = game.broadcasts.some((b) => b.kind !== 'radio')
  const otherMarket = !marketId && marketConfidence === 'user'
  const badge = kindBadge(w, !!marketId || otherMarket, hasTv)
  const notes = w.notes.filter((n) => !n.startsWith('Streaming table:') && !/506sports/.test(n) && !/NFL\.com Ways to Watch/.test(n))
  const link506 = game.seasonType === 'reg' ? `https://www.506sports.com/nfl.php?yr=${game.season}&wk=${game.week}` : null
  const station = w.station

  return (
    <Card aria-label="Where to watch">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">Where to watch</h3>
        <Chip variant={badge.variant}>{badge.label}</Chip>
      </div>

      <div className="mt-3 flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-bg-2 text-ink-1">
          <Tv aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight font-bold uppercase">{w.network ?? 'Network not announced yet'}</p>
          {station ? (
            <p className="text-sm text-ink-0">
              {station.callSign}
              {station.channel ? <span className="tabular"> · Ch. {station.channel}</span> : <span className="text-ink-2"> · channel not verified</span>}
              <span className="text-ink-1"> in {station.market}</span>
              {w.kind === 'regional_unconfirmed' ? <span className="text-ink-2"> (if it carries the game)</span> : null}
            </p>
          ) : marketId && marketLabel && w.kind !== 'national' ? (
            <p className="text-sm text-ink-1">Your market: {marketLabel}</p>
          ) : null}
          <KickoffLine game={game} className="mt-1" />
        </div>
      </div>

      {w.streaming.length || w.inMarketStreaming.length ? (
        <div className="mt-3 flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-bg-2 text-ink-1">
            <Smartphone aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 text-sm">
            {w.streaming.length ? (
              <p>
                <span className="text-ink-1">Stream: </span>
                {w.streaming.join(', ')}
              </p>
            ) : null}
            {w.inMarketStreaming.length ? (
              <p>
                <span className="text-ink-1">In-market streaming: </span>
                {w.inMarketStreaming.join(', ')}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {!compact ? (
        <div className="mt-3 flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-bg-2 text-ink-1">
            <Radio aria-hidden="true" className="size-5" />
          </span>
          <p className="min-w-0 text-sm">
            <span className="text-ink-1">Radio: </span>
            {w.radio.join(' · ')}
          </p>
        </div>
      ) : null}

      {notes.length && !compact ? (
        <ul className="mt-3 space-y-1 text-sm text-ink-1">
          {notes.map((n) => (
            <li key={n}>
              <Note text={n} />
            </li>
          ))}
        </ul>
      ) : compact && notes[0] ? (
        <p className="mt-3 text-sm text-ink-1">
          <Note text={notes[0]} />
        </p>
      ) : null}

      <div className={cn('mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm')}>
        <ExternalLink href={w.officialLookupUrl} className="min-h-11">
          NFL.com Ways to Watch
        </ExternalLink>
        {link506 ? (
          <ExternalLink href={link506} className="min-h-11">
            506sports coverage map
          </ExternalLink>
        ) : null}
        {!marketId ? (
          <Link to="/settings" className="inline-flex min-h-11 items-center font-semibold text-stripe hover:underline">
            {otherMarket ? 'Change TV market' : 'Set your TV market'}
          </Link>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-ink-2">Streaming table: {w.tableSeason} season. Listings can change; confirm with the official lookup.</p>
    </Card>
  )
}

export default WatchCard
