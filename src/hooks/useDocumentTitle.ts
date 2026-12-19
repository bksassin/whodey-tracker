import { useEffect } from 'react'
import { APP_NAME } from '@/lib/config'
import { clockLabel } from '@/lib/time'
import type { TeamRef } from '@/lib/types'

/** "Schedule · Who Dey Tracker"; empty parts are dropped; no parts → the app name alone. */
export function pageTitle(...parts: Array<string | null | undefined | false>): string {
  return [...parts.filter((p): p is string => !!p), APP_NAME].join(' · ')
}

export interface ScoreTitleInput {
  state: 'pre' | 'in' | 'post' | undefined
  status?: string
  period?: number
  clock?: string
  home: TeamRef
  away: TeamRef
  homeScore: number | null
  awayScore: number | null
}

const isCin = (t: TeamRef) => t.abbr === 'CIN'

/**
 * Short score line for titles: Bengals first ("CIN 17-13 KC · Q3 4:12", "FINAL CIN 30-20 KC").
 * Returns null before kickoff or without scores.
 */
export function scoreTitle(g: ScoreTitleInput): string | null {
  if ((g.state !== 'in' && g.state !== 'post') || g.homeScore == null || g.awayScore == null) return null
  const cinHome = isCin(g.home)
  const [a, as, b, bs] = cinHome ? [g.home, g.homeScore, g.away, g.awayScore] as const : [g.away, g.awayScore, g.home, g.homeScore] as const
  const score = `${a.abbr} ${as}-${bs} ${b.abbr}`
  if (g.state === 'post') return `FINAL ${score}`
  const clock = g.period ? clockLabel(g.period, g.clock ?? '', g.status ?? '') : null
  return clock ? `${score} · ${clock}` : score
}

/** Share text for a final: "Bengals 30, Chiefs 20 · Final" (Bengals first). */
export function finalShareText(g: { home: TeamRef; away: TeamRef; homeScore: number; awayScore: number; overtime?: boolean }): string {
  const [a, as, b, bs] = isCin(g.home) ? [g.home, g.homeScore, g.away, g.awayScore] as const : [g.away, g.awayScore, g.home, g.homeScore] as const
  return `${a.name} ${as}, ${b.name} ${bs} · ${g.overtime ? 'Final/OT' : 'Final'}`
}

/** Sets document.title while mounted (null leaves it alone); restores the app name on unmount. */
export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    if (title) document.title = title
  }, [title])
  useEffect(() => () => {
    document.title = APP_NAME
  }, [])
}

/** Shows a dot app badge (installed PWA) while `active`; cleared when inactive or on unmount. */
export function useLiveAppBadge(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || typeof navigator.setAppBadge !== 'function') return
    try {
      void navigator.setAppBadge().catch(() => {})
    } catch {
      /* unsupported */
    }
    return () => {
      try {
        void navigator.clearAppBadge?.().catch(() => {})
      } catch {
        /* unsupported */
      }
    }
  }, [active])
}
