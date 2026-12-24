// Betting lines shown as INFORMATION ONLY (ESPN core odds, DraftKings). No sportsbook links,
// no calls to action. Everything here renders nothing when Settings > "Show betting lines" is off.
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, ChevronRight, Minus } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Term } from '@/components/ui/Term'
import { useGameOdds, useSeason } from '@/hooks/queries'
import { cn } from '@/lib/cn'
import {
  ATS_WORD,
  ODDS_ATTRIBUTION,
  ODDS_DISCLAIMER,
  TOTAL_WORD,
  hasFinalWithOdds,
  headlineLine,
  lineSummary,
  moneylineText,
  recordText,
  signedLine,
  spreadText,
  totalText,
} from '@/lib/odds'
import { plainAtsRecord, plainOddsResult, plainOddsSentence, plainOuRecord } from '@/lib/plain'
import type { AtsResult, Game, GameOdds, OddsLine, OddsResponse, TotalResult } from '@/lib/types'

import { useSettings, useSimpleMode } from '@/store/settings'

const ATS_VARIANT: Record<AtsResult, 'win' | 'loss' | 'tie'> = { cover: 'win', loss: 'loss', push: 'tie' }

export function AtsBadge({ ats }: { ats: AtsResult }) {
  return (
    <Chip variant={ATS_VARIANT[ats]} className="h-5 px-1.5 text-[10px]" title={`Against the spread: ${ATS_WORD[ats]}`}>
      {ATS_WORD[ats]}
    </Chip>
  )
}

/**
 * Over/under result as a neutral chip: an arrow for the direction and the points actually
 * scored, e.g. "▲ Over 53". Neither outcome is good or bad for the Bengals, so no win/loss colours.
 */
export function TotalBadge({ total, points, line }: { total: TotalResult; points: number | null; line: number | null }) {
  const Icon = total === 'over' ? ArrowUp : total === 'under' ? ArrowDown : Minus
  const tone = total === 'over' ? 'text-stripe' : total === 'under' ? 'text-ink-1' : 'text-tie'
  const label = `${TOTAL_WORD[total]}${points != null ? ` ${points}` : ''}`
  const title = line != null && points != null ? `${points} points scored against a total of ${line}: ${TOTAL_WORD[total]}` : `Total: ${TOTAL_WORD[total]}`
  return (
    <span
      className="inline-flex h-5 items-center gap-0.5 rounded-full border border-line bg-bg-2 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-0 tabular"
      title={title}
    >
      <Icon aria-hidden="true" className={cn('size-3', tone)} strokeWidth={2.5} />
      {label}
    </span>
  )
}

/**
 * "CIN -3.5 · O/U 55.5" with tap-to-explain on each part in "New to football" mode (same text as
 * lineSummary otherwise). Do not use inside a link.
 */
export function LineText({ line }: { line: OddsLine | null | undefined }) {
  const spread = spreadText(line)
  const total = totalText(line?.total)
  if (!spread && !total) return null
  return (
    <>
      {spread ? <Term id="spread">{spread}</Term> : null}
      {spread && total ? ' · ' : null}
      {total ? <Term id="over-under">{total}</Term> : null}
    </>
  )
}

/** Index a season response by game id (empty when the setting is off or nothing loaded). */
export function useOddsIndex(data: OddsResponse | undefined): Map<string, GameOdds> {
  const show = useSettings((s) => s.showOdds)
  if (!show || !data) return new Map()
  return new Map(data.games.map((g) => [g.gameId, g]))
}

/** Compact schedule-row line: "Line CIN -3.5 · O/U 55.5" or "Close KC -1.5 · O/U 49.5 [Covered] Over". */
export function OddsInline({ odds, points = null, className }: { odds: GameOdds | undefined; points?: number | null; className?: string }) {
  const simple = useSimpleMode()
  if (!odds) return null
  const head = headlineLine(odds)
  const text = lineSummary(head?.line)
  if (!head || !text) return null
  const { ats, total } = odds.result
  // "New to football": the result vs the line in words (plain text: this sits inside a link).
  const plain = simple ? plainOddsResult(ats, total) : null
  return (
    <div className={cn('text-xs text-ink-1 tabular', className)}>
      <p className="whitespace-nowrap">
        <span className="text-ink-2">{head.kind === 'close' ? 'Close' : 'Line'}</span> {text}
      </p>
      {ats || total ? (
        <p className="mt-1 flex items-center gap-x-2">
          {ats ? <AtsBadge ats={ats} /> : null}
          {total ? <TotalBadge total={total} points={points} line={head.line.total} /> : null}
        </p>
      ) : null}
      {plain ? <p className="mt-1 whitespace-normal text-ink-1">{plain}</p> : null}
    </div>
  )
}

/** "ATS 8-5-0 · O/U 7-6" strip plus the attribution note. Renders nothing without lines. */
export function OddsRecordStrip({ data, className }: { data: OddsResponse | undefined; className?: string }) {
  const show = useSettings((s) => s.showOdds)
  const simple = useSimpleMode()
  if (!show || !data || data.games.length === 0) return null
  const r = recordText(data)
  const plain = simple
    ? [
        plainAtsRecord({ w: data.ats.wins, l: data.ats.losses, t: data.ats.pushes }),
        plainOuRecord({ w: data.totals.over, l: data.totals.under, t: data.totals.push }),
      ].filter(Boolean)
    : []
  return (
    <div className={cn('text-xs text-ink-2', className)}>
      {hasFinalWithOdds(data) ? (
        <p className="text-sm text-ink-1 tabular">
          <abbr title="Against the spread (wins-losses-pushes)" className="no-underline">
            <Term id="ats">ATS</Term>
          </abbr>{' '}
          <span className="font-semibold text-ink-0">{r.ats}</span>
          <span aria-hidden="true"> · </span>
          <abbr title="Over/under (overs-unders)" className="no-underline">
            <Term id="over-under">O/U</Term>
          </abbr>{' '}
          <span className="font-semibold text-ink-0">{r.ou}</span>
          <span className="text-ink-2"> · {data.season}</span>
        </p>
      ) : null}
      {plain.length && hasFinalWithOdds(data) ? <p className="mt-0.5 text-xs text-ink-1">{plain.join(' ')}</p> : null}
      <p className="mt-0.5">
        {ODDS_ATTRIBUTION}{' '}
        <Link to="/odds" className="inline-flex items-center font-semibold text-stripe hover:underline press-fade">
          History since 1999
          <ChevronRight aria-hidden="true" className="size-3.5" />
        </Link>
      </p>
    </div>
  )
}

/** Home cards: "Line: CIN -3.5 · O/U 55.5" (or "Kickoff line:" once ESPN has the closing line). */
export function OddsHomeLine({ game, className }: { game: Game; className?: string }) {
  const simple = useSimpleMode()
  const odds = useGameOdds(game.seasonType === 'pre' ? null : game.id, game.season)
  if (!odds) return null
  const head = headlineLine(odds)
  const text = lineSummary(head?.line)
  if (!head || !text) return null
  const line = (
    <p className={cn('text-sm text-ink-1 tabular', !simple && className)} title={ODDS_DISCLAIMER}>
      <span className="text-ink-2">{head.kind === 'close' ? 'Kickoff line' : 'Line'}:</span> <LineText line={head.line} />
    </p>
  )
  // "New to football": what the line means, in words (information only).
  const plain = simple ? plainOddsSentence(head.line) : null
  if (!simple) return line
  return (
    <div className={className}>
      {line}
      {plain ? <p className="text-xs text-ink-2">{plain}</p> : null}
    </div>
  )
}

/** Home matchup hero chip: "Line CIN -3 · O/U 55.5" (information only; nothing when odds are off or unknown). */
export function OddsLineChip({ game }: { game: Game }) {
  const odds = useGameOdds(game.seasonType === 'pre' ? null : game.id, game.season)
  const head = odds ? headlineLine(odds) : null
  if (!head || !lineSummary(head.line)) return null
  return (
    <Chip variant="info" className="normal-case tracking-normal" title={ODDS_DISCLAIMER}>
      <span className="text-ink-2">{head.kind === 'close' ? 'Kickoff line' : 'Line'}</span>
      <span className="text-ink-0">
        <LineText line={head.line} />
      </span>
    </Chip>
  )
}

/** "New to football": the headline line in words, under the Home matchup hero. Nothing when the mode is off. */
export function OddsPlainNote({ game, className }: { game: Game; className?: string }) {
  const simple = useSimpleMode()
  const odds = useGameOdds(simple && game.seasonType !== 'pre' ? game.id : null, game.season)
  const head = odds ? headlineLine(odds) : null
  const plain = head ? plainOddsSentence(head.line) : null
  if (!plain) return null
  return <p className={cn('text-xs text-ink-2', className)}>{plain}</p>
}

/** Small chip near the live scoreboard status: "Line CIN -3.5". */
export function OddsChip({ gameId }: { gameId: string }) {
  const seasonQ = useSeason()
  const odds = useGameOdds(gameId, seasonQ.data?.year)
  const head = odds ? headlineLine(odds) : null
  const text = spreadText(head?.line)
  if (!head || !text) return null
  return (
    <Chip variant="info" className="normal-case tracking-normal" title={`${head.kind === 'close' ? 'Closing' : 'Current'} line. ${ODDS_DISCLAIMER}`}>
      Line <Term id="spread">{text}</Term>
    </Chip>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-24 shrink-0 text-ink-2">{label}</dt>
      <dd className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1 tabular">{children}</dd>
    </div>
  )
}

/** Game details: open / close (or current) / moneylines and, for finals, the result vs the line. */
export function OddsCard({ game }: { game: Game }) {
  const simple = useSimpleMode()
  const odds = useGameOdds(game.seasonType === 'pre' ? null : game.id, game.season)
  if (!odds) return null
  const settle = odds.close ?? odds.current
  const settleLabel = odds.close ? 'Close' : 'Current'
  const { ats, total, finalMargin } = odds.result
  // "New to football": what the line means in words (information only).
  const plain = simple ? plainOddsSentence(settle ?? odds.open, game.state === 'post') : null
  // The schedule team's line (schedule games are from the followed team's side).
  const bl = odds.bengalsLine
  const us = game.isHome ? game.home : game.away
  const awayMl = moneylineText(odds.awayMoneyline)
  const homeMl = moneylineText(odds.homeMoneyline)
  const sum = game.homeScore != null && game.awayScore != null ? game.homeScore + game.awayScore : null
  return (
    <Card aria-label="Odds">
      <h2 className="font-display text-lg font-bold uppercase tracking-wide">Odds</h2>
      <dl className="mt-2 space-y-2 text-sm">
        {odds.open ? <Row label={<Term id="opening-closing">Open</Term>}>{lineSummary(odds.open) ? <LineText line={odds.open} /> : '–'}</Row> : null}
        {settle ? <Row label={<Term id="opening-closing">{settleLabel}</Term>}>{lineSummary(settle) ? <LineText line={settle} /> : '–'}</Row> : null}
        {awayMl || homeMl ? (
          <Row label={<Term id="moneyline">Moneyline</Term>}>
            {[awayMl ? `${game.away.abbr} ${awayMl}` : null, homeMl ? `${game.home.abbr} ${homeMl}` : null].filter(Boolean).join(' · ')}
          </Row>
        ) : null}
        {finalMargin != null && ats && bl != null ? (
          <Row label={<Term id="ats">Vs spread</Term>}>
            <span>
              {finalMargin > 0 ? 'Won' : finalMargin < 0 ? 'Lost' : 'Tied'}
              {finalMargin ? ` by ${Math.abs(finalMargin)}` : ''} with {us.abbr} {signedLine(bl)}
            </span>
            <AtsBadge ats={ats} />
          </Row>
        ) : null}
        {total && sum != null && settle?.total != null ? (
          <Row label={<Term id="over-under">Total</Term>}>
            <span>
              {sum} points vs {settle.total}
            </span>
            <TotalBadge total={total} points={sum} line={settle.total} />
          </Row>
        ) : null}
      </dl>
      {plain ? <p className="mt-3 text-sm text-ink-1">{plain}</p> : null}
      <p className="mt-3 text-xs text-ink-2">{ODDS_DISCLAIMER}</p>
    </Card>
  )
}
