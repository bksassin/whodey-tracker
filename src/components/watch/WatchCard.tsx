import { useId, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown, Globe, MapPin, Radio, Smartphone, Tv } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip, type ChipVariant } from '@/components/ui/Chip'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { KickoffLine } from '@/components/home/Kickoff'
import { cn } from '@/lib/cn'
import { cardNotes, resolveWatch, watchTables, type WatchInfo, type WatchKind } from '@/lib/watch'
import type { Game } from '@/lib/types'
import { useRegion, useSettings } from '@/store/settings'
import { LINKS } from '@/lib/config'
import { useMarketSheet } from '@/store/ui'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { buttonStyles } from '@/components/ui/Button'

export interface WatchCardProps {
  game: Game
  compact?: boolean
  /** Home: show the network and market up front, with streaming, radio and links behind a dropdown. */
  collapsible?: boolean
}

/** "More ways to watch" toggle; the content stays in the page (hidden) so the card height animates. */
function MoreWaysToWatch({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="mt-2 border-t border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="press-fade flex min-h-11 w-full items-center justify-between gap-2 pt-2 text-sm font-semibold text-stripe"
      >
        {open ? 'Fewer details' : 'Stream, radio and more'}
        <ChevronDown aria-hidden="true" className={cn('size-5 transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      <div
        id={id}
        className={cn('grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
        inert={!open}
      >
        <div className="min-h-0 overflow-hidden">{children}</div>
      </div>
    </div>
  )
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

/** Outside the US: NFL Game Pass on DAZN, plus the NFL's per-country TV guide. */
function IntlWatchCard({ game, compact }: WatchCardProps) {
  return (
    <Card aria-label="Where to watch">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">Where to watch</h3>
        <Chip variant="info">Outside the US</Chip>
      </div>
      <div className="mt-3 flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-bg-2 text-ink-1">
          <Globe aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight font-bold uppercase">NFL Game Pass</p>
          <p className="text-sm text-ink-0">Every game live on DAZN in most countries</p>
          <KickoffLine game={game} className="mt-1" />
        </div>
      </div>
      {!compact ? <p className="mt-3 text-sm text-ink-1">Some countries also show games on local TV. The NFL lists the partners for each country.</p> : null}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <ExternalLink href={LINKS.nflGamePass} className="min-h-11">
          NFL Game Pass on DAZN
        </ExternalLink>
        <ExternalLink href={LINKS.nflInternational} className="min-h-11">
          NFL international
        </ExternalLink>
        {!compact ? (
          <Link to="/settings" className="inline-flex min-h-11 items-center font-semibold text-stripe hover:underline press-fade">
            In the US? Change region
          </Link>
        ) : null}
      </div>
    </Card>
  )
}

export function WatchCard(props: WatchCardProps) {
  const region = useRegion()
  return region === 'intl' ? <IntlWatchCard {...props} /> : <UsWatchCard {...props} />
}

function UsWatchCard({ game, compact, collapsible }: WatchCardProps) {
  const marketId = useSettings((s) => s.marketId)
  const marketConfidence = useSettings((s) => s.marketConfidence)
  const teamId = useMyTeamId()
  const marketLabel = useSettings((s) => s.marketLabel)
  const w = resolveWatch(game, { marketId, marketConfidence }, watchTables(teamId))
  const hasTv = game.broadcasts.some((b) => b.kind !== 'radio')
  const otherMarket = !marketId && marketConfidence === 'user'
  const badge = kindBadge(w, !!marketId || otherMarket, hasTv)
  const notes = cardNotes(w)
  // The coverage map only answers a question when the local station may or may not carry the game.
  const link506 = game.seasonType === 'reg' && w.kind === 'regional_unconfirmed' ? `https://www.506sports.com/nfl.php?yr=${game.season}&wk=${game.week}` : null
  const station = w.station
  const showSheet = useMarketSheet((s) => s.show)
  const onboardingDone = useSettings((s) => s.onboardingDone)
  // One clear inline invite while nothing is set; after "Skip for now" it drops back to the quiet link below.
  const invite = !marketId && !otherMarket && !onboardingDone

  const details = (
    <>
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
          {otherMarket ? (
            <Link to="/settings" className="inline-flex min-h-11 items-center font-semibold text-stripe hover:underline press-fade">
              Change TV market
            </Link>
          ) : !marketId && !invite ? (
            <button type="button" onClick={showSheet} className="inline-flex min-h-11 items-center font-semibold text-stripe hover:underline press-fade">
              Set your TV market
            </button>
          ) : null}
        </div>
    </>
  )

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

      {invite ? (
        <button type="button" onClick={showSheet} className={cn(buttonStyles('primary', 'md', true), 'mt-3 sm:w-auto')}>
          <MapPin aria-hidden="true" className="size-4" />
          Find my local channel
        </button>
      ) : null}

      {collapsible ? <MoreWaysToWatch>{details}</MoreWaysToWatch> : details}
    </Card>
  )
}

/**
 * One-line "where to watch" for live Home (UX audit C6): TV network (+ local station) and the radio flagship,
 * so a fan who tunes in late can find the channel without the full card.
 */
export function WatchLine(props: { game: Game; className?: string }) {
  const region = useRegion()
  if (region === 'intl') {
    return (
      <Card aria-label="Where to watch" padded={false} className={cn('px-4 py-3 sm:px-5', props.className)}>
        <p className="flex items-center gap-1.5 text-sm">
          <Globe aria-hidden="true" className="size-4 shrink-0 text-ink-1" />
          <span className="font-semibold text-ink-0">NFL Game Pass</span>
          <span className="text-ink-1">on DAZN</span>
        </p>
      </Card>
    )
  }
  return <UsWatchLine {...props} />
}

function UsWatchLine({ game, className }: { game: Game; className?: string }) {
  const marketId = useSettings((s) => s.marketId)
  const marketConfidence = useSettings((s) => s.marketConfidence)
  const teamId = useMyTeamId()
  const w = resolveWatch(game, { marketId, marketConfidence }, watchTables(teamId))
  const station = w.station
  const radio = w.radio[0]
  if (!w.network && !radio) return null
  return (
    <Card aria-label="Where to watch" padded={false} className={cn('px-4 py-3 sm:px-5', className)}>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {w.network ? (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Tv aria-hidden="true" className="size-4 shrink-0 text-ink-1" />
            <span className="sr-only">TV: </span>
            <span className="font-semibold text-ink-0">{w.network}</span>
            {station ? (
              <span className="text-ink-1 tabular">
                {station.callSign}
                {station.channel ? ` Ch. ${station.channel}` : ''}
              </span>
            ) : null}
          </span>
        ) : null}
        {radio ? (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Radio aria-hidden="true" className="size-4 shrink-0 text-ink-1" />
            <span className="sr-only">Radio: </span>
            <span className="text-ink-1">{radio}</span>
          </span>
        ) : null}
      </p>
    </Card>
  )
}

export default WatchCard
