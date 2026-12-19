import { useEffect, useState, type RefObject } from 'react'
import { cn } from '@/lib/cn'
import { clockLabel } from '@/lib/time'
import type { LiveGame } from '@/lib/types'
import { situationParts } from './SituationLine'

/** App header height (matches AppShell's sticky header and the game page's sticky nav offset). */
const HEADER_PX = 56

/**
 * True once `ref`'s element has scrolled up behind the app header (not when it is below the fold).
 * `extraTopPx`: other sticky chrome under the header (e.g. the game page's section nav).
 */
export function useScrolledPast(ref: RefObject<HTMLElement | null>, enabled: boolean, extraTopPx = 0): boolean {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') {
      setPast(false)
      return
    }
    const top = HEADER_PX + extraTopPx
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return
        setPast(!e.isIntersecting && e.boundingClientRect.bottom <= top + 1)
      },
      { rootMargin: `-${top}px 0px 0px 0px`, threshold: 0 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref, enabled, extraTopPx])
  return past
}

/** "KC 13 – 17 CIN · Q3 4:12 · 2nd & 6 · KC 34": away first, like the scoreboard. */
export function miniScoreParts(live: LiveGame) {
  const sit = situationParts(live)
  return {
    score: `${live.away.abbr} ${live.awayScore} – ${live.homeScore} ${live.home.abbr}`,
    clock: clockLabel(live.period, live.clock, live.status),
    dd: sit?.dd ?? null,
    ballOn: sit?.ballOn ?? null,
  }
}

/**
 * Slim score + clock + down & distance bar shown while the main scoreboard is scrolled away.
 * Absolutely positioned by the parent (overlay: no layout shift). Tapping it scrolls back to the scoreboard.
 */
export function MiniScoreBar({ live, visible, target, className }: { live: LiveGame; visible: boolean; target: RefObject<HTMLElement | null>; className?: string }) {
  if (live.state !== 'in') return null
  const { score, clock, dd, ballOn } = miniScoreParts(live)
  const backToTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }
  return (
    <div
      aria-hidden={!visible}
      className={cn(
        'border-b border-line bg-bg-0/90 backdrop-blur-md transition-[opacity,translate] duration-150 motion-reduce:transition-none',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none invisible -translate-y-1 opacity-0',
        className,
      )}
    >
      <button
        type="button"
        tabIndex={visible ? 0 : -1}
        onClick={backToTop}
        aria-label={`${score}, ${clock}${dd ? `, ${dd}` : ''}${ballOn ? ` at ${ballOn}` : ''}. Back to scoreboard`}
        className="flex min-h-10 w-full items-center gap-2 overflow-hidden px-4 text-left text-sm whitespace-nowrap lg:px-0"
      >
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-live animate-live-pulse" />
        <span className="font-display text-base font-bold uppercase tabular">{score}</span>
        <span className="text-ink-2">·</span>
        <span className="font-semibold tabular">{clock}</span>
        {dd ? (
          <>
            <span className="text-ink-2">·</span>
            <span className="tabular">{dd}</span>
          </>
        ) : null}
        {ballOn ? (
          <>
            <span className="text-ink-2 max-[359px]:hidden">·</span>
            <span className="truncate text-ink-1 tabular max-[359px]:hidden">{ballOn}</span>
          </>
        ) : null}
      </button>
    </div>
  )
}
