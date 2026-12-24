import { Link } from '@tanstack/react-router'
import { MapPin } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { usePregame } from '@/hooks/queries'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useResolvedTimeZone, useUnits } from '@/store/settings'
import { tempUnitWords, tempValue, windText } from '@/lib/region'
import { LINKS } from '@/lib/config'
import { fmtTime } from '@/lib/time'
import { cn } from '@/lib/cn'
import type { KickoffWeather, Predictor, TeamRef } from '@/lib/types'
import { venueLine, weatherDetails, weatherIcon, winSplit } from './weather'

const FPI_CAPTION = 'ESPN FPI model estimate. Not a prediction from this app.'

function Temp({ f, className }: { f: number; className?: string }) {
  const units = useUnits()
  return (
    <span className={className}>
      {tempValue(f, units)}
      <span aria-hidden="true">°</span>
      <span className="sr-only"> {tempUnitWords(units)}</span>
    </span>
  )
}

function OpenMeteoCredit({ className }: { className?: string }) {
  return (
    <p className={cn('text-xs text-ink-2', className)}>
      Weather data by{' '}
      <ExternalLink href={LINKS.openMeteo} className="text-ink-2" showIcon={false}>
        Open-Meteo.com
      </ExternalLink>
    </p>
  )
}

function WeatherPart({ weather, kickoff }: { weather: KickoffWeather; kickoff: string | null }) {
  const tz = useResolvedTimeZone()
  const Icon = weatherIcon(weather)
  const units = useUnits()
  const details = weatherDetails(weather, units)
  const when = kickoff ?? weather.at
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">
        {weather.isForecast ? `Forecast for ${fmtTime(when, tz)} kickoff` : 'Conditions at kickoff'}
      </p>
      <div className="mt-2 flex items-center gap-3">
        <Icon aria-hidden="true" className="size-10 shrink-0 text-stripe" strokeWidth={1.75} />
        {weather.tempF != null ? <Temp f={weather.tempF} className="font-display text-5xl leading-none font-bold tabular" /> : null}
        <span className="text-lg font-semibold">{weather.summary}</span>
      </div>
      {details.length ? <p className="mt-2 text-sm text-ink-1 tabular">{details.join(' · ')}</p> : null}
    </div>
  )
}

/** Split bar: the followed team's side orange, opponent neutral. Away on the left, as in the hero. */
export function WinChanceBar({ predictor, home, away, className }: { predictor: Predictor; home: TeamRef; away: TeamRef; className?: string }) {
  const s = winSplit(predictor)
  const mine = useMyTeam().team.abbr
  const hasMine = home.abbr === mine || away.abbr === mine
  const sideClass = (abbr: string, fallback: string) => (abbr === mine ? 'bg-stripe' : hasMine ? 'bg-bg-2' : fallback)
  const label = (t: TeamRef, pct: number, align: 'left' | 'right') => {
    const isMine = t.abbr === mine
    return (
      <span className={cn('flex flex-col', align === 'right' && 'items-end text-right')}>
        <span className={cn('font-display text-2xl leading-none font-bold tabular', isMine && 'text-stripe')}>{pct}%</span>
        <span className="mt-1 text-xs text-ink-1">
          <span className="font-semibold text-ink-0">{t.abbr}</span>
          {isMine ? ' · Bengals' : ` · ${t.name}`}
        </span>
      </span>
    )
  }
  return (
    <div className={className}>
      <div className="flex items-end justify-between gap-3">
        {label(away, s.awayPct, 'left')}
        {label(home, s.homePct, 'right')}
      </div>
      <div
        role="img"
        aria-label={`ESPN FPI win chance: ${away.abbr} ${s.awayPct}%, ${home.abbr} ${s.homePct}%`}
        className="mt-2 flex h-3 overflow-hidden rounded-full border border-line bg-bg-2"
      >
        <div className={sideClass(away.abbr, 'bg-ink-2')} style={{ width: `${s.awayShare}%` }} />
        <div className={cn('border-l border-bg-0', sideClass(home.abbr, 'bg-bg-2'))} style={{ width: `${100 - s.awayShare}%` }} />
      </div>
    </div>
  )
}

function WinPart({ predictor, home, away }: { predictor: Predictor; home: TeamRef; away: TeamRef }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">ESPN FPI pre-game win chance</p>
      <WinChanceBar predictor={predictor} home={home} away={away} className="mt-3" />
      {predictor.matchupQuality != null ? (
        <p className="mt-2 text-sm text-ink-1 tabular">Matchup quality {Math.round(predictor.matchupQuality)}/100</p>
      ) : null}
      <p className="mt-1 text-xs text-ink-2">{FPI_CAPTION}</p>
    </div>
  )
}

/** Game page, before kickoff: weather at kickoff and the ESPN FPI win chance. */
export function PregameCard({ eventId, home, away, className }: { eventId: string; home: TeamRef; away: TeamRef; className?: string }) {
  const q = usePregame(eventId)
  if (q.isLoading) {
    return (
      <div className={className}>
        <SkeletonBlock shape="table" count={2} label="Loading kickoff conditions" />
      </div>
    )
  }
  const p = q.data
  if (!p || q.isError) return null
  const { weather, predictor, venue } = p
  if (!weather && !predictor && !p.weatherNote && !venue) return null
  return (
    <Card aria-labelledby="pregame-title" className={className}>
      <h2 id="pregame-title" className="font-display text-lg font-bold uppercase tracking-wide">
        Kickoff conditions
      </h2>
      <div className={cn('mt-3 grid gap-5', predictor && 'sm:grid-cols-2 sm:gap-6')}>
        <div className="space-y-2">
          {weather ? (
            <WeatherPart weather={weather} kickoff={p.kickoff} />
          ) : p.weatherNote ? (
            <p className="text-sm text-ink-1">{p.weatherNote}</p>
          ) : null}
          {venue ? (
            <p className="flex items-start gap-1.5 text-sm text-ink-1">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
              {venueLine(venue)}
            </p>
          ) : null}
        </div>
        {predictor ? (
          <div className="border-line max-sm:border-t max-sm:pt-4 sm:border-l sm:pl-6">
            <WinPart predictor={predictor} home={home} away={away} />
          </div>
        ) : null}
      </div>
      {weather ? <OpenMeteoCredit className="mt-4" /> : null}
    </Card>
  )
}

/** The followed team's (`myAbbr`) FPI win chance, else the away team's. */
function fpiText(predictor: Predictor, home: TeamRef, away: TeamRef, myAbbr: string, prefix = 'ESPN FPI'): string {
  const s = winSplit(predictor)
  const team = home.abbr === myAbbr ? home : away
  return `${prefix}: ${team.abbr} ${team === home ? s.homePct : s.awayPct}%`
}

/** Compact one-liner for the Home game-day hero: "51° Clear · Wind 9 mph · ESPN FPI: CIN 62%". */
export function PregameTeaser({ eventId, home, away, className }: { eventId: string; home: TeamRef; away: TeamRef; className?: string }) {
  const q = usePregame(eventId)
  const myAbbr = useMyTeam().team.abbr
  const units = useUnits()
  const p = q.data
  if (!p || q.isError || (!p.weather && !p.predictor)) return null
  const w = p.weather
  const Icon = w ? weatherIcon(w) : null
  const wind = w?.windMph != null && Math.round(w.windMph) > 0 ? `Wind ${windText(w.windMph, units)}` : null
  return (
    <Link
      to="/game/$gameId"
      params={{ gameId: eventId }}
      className={cn('press-fade inline-flex min-h-11 flex-wrap items-center justify-center gap-x-1.5 text-sm text-ink-1 hover:text-ink-0', className)}
    >
      {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0 text-stripe" /> : null}
      {w ? (
        <span className="tabular">
          {w.tempF != null ? (
            <>
              <Temp f={w.tempF} className="font-semibold text-ink-0" />{' '}
            </>
          ) : null}
          {w.summary}
          {wind ? ` · ${wind}` : ''}
        </span>
      ) : null}
      {p.predictor ? <span className="tabular">{w ? '· ' : ''}{fpiText(p.predictor, home, away, myAbbr)}</span> : null}
    </Link>
  )
}

/**
 * Home matchup hero chips: weather at kickoff ("51° Clear · Wind 9 mph") and the ESPN FPI
 * number ("ESPN FPI: CIN 62%"). Same data and wording as PregameTeaser, as chips.
 */
export function PregameChips({ eventId, home, away }: { eventId: string; home: TeamRef; away: TeamRef }) {
  const q = usePregame(eventId)
  const myAbbr = useMyTeam().team.abbr
  const units = useUnits()
  const p = q.data
  if (!p || q.isError || (!p.weather && !p.predictor)) return null
  const w = p.weather
  const Icon = w ? weatherIcon(w) : null
  const wind = w?.windMph != null && Math.round(w.windMph) > 0 ? `Wind ${windText(w.windMph, units)}` : null
  const chip = 'normal-case tracking-normal'
  return (
    <>
      {w ? (
        <Chip variant="info" className={chip} title={w.isForecast ? 'Forecast for kickoff' : 'Conditions at kickoff'}>
          {Icon ? <Icon aria-hidden="true" className="size-3.5 shrink-0 text-stripe" /> : null}
          <span>
            {w.tempF != null ? (
              <>
                <Temp f={w.tempF} className="text-ink-0" />{' '}
              </>
            ) : null}
            {w.summary}
            {wind ? ` · ${wind}` : ''}
          </span>
        </Chip>
      ) : null}
      {p.predictor ? (
        <Chip variant="info" className={chip} title={FPI_CAPTION}>
          {fpiText(p.predictor, home, away, myAbbr)}
        </Chip>
      ) : null}
    </>
  )
}

/** NextUpCard one-liner: "51° Clear at kickoff" (only when weather exists). */
export function KickoffWeatherLine({ eventId, className }: { eventId: string | undefined; className?: string }) {
  const q = usePregame(eventId)
  const w = q.data?.weather
  if (!w || q.isError) return null
  const Icon = weatherIcon(w)
  return (
    <p className={cn('flex items-center gap-1.5 text-sm text-ink-1 tabular', className)}>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-stripe" />
      <span>
        {w.tempF != null ? (
          <>
            <Temp f={w.tempF} className="font-semibold text-ink-0" />{' '}
          </>
        ) : null}
        {w.summary} {w.isForecast ? 'forecast at kickoff' : 'at kickoff'}
      </span>
    </p>
  )
}

/** Final game pages: one compact card with the conditions at kickoff and the pre-game FPI number. */
export function FinalConditions({ eventId, home, away, className }: { eventId: string; home: TeamRef; away: TeamRef; className?: string }) {
  const q = usePregame(eventId)
  const myAbbr = useMyTeam().team.abbr
  const units = useUnits()
  const p = q.data
  if (!p || q.isError || (!p.weather && !p.predictor && !p.weatherNote)) return null
  const w = p.weather
  const Icon = w ? weatherIcon(w) : null
  const details = w ? weatherDetails(w, units) : []
  return (
    <Card aria-labelledby="conditions-title" className={className}>
      <h2 id="conditions-title" className="font-display text-lg font-bold uppercase tracking-wide">
        Conditions at kickoff
      </h2>
      {w ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-ink-1 tabular">
          {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0 text-stripe" /> : null}
          {w.tempF != null ? <Temp f={w.tempF} className="font-semibold text-ink-0" /> : null}
          <span className="text-ink-0">{w.summary}</span>
          {details.length ? <span>· {details.join(' · ')}</span> : null}
        </p>
      ) : p.weatherNote ? (
        <p className="mt-2 text-sm text-ink-1">{p.weatherNote}</p>
      ) : null}
      {p.predictor ? (
        <p className="mt-1 text-sm text-ink-1 tabular">
          {fpiText(p.predictor, home, away, myAbbr, 'ESPN FPI pre-game win chance')}
        </p>
      ) : null}
      {w ? <OpenMeteoCredit className="mt-2" /> : null}
    </Card>
  )
}
