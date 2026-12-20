import { useEffect, useRef, useState } from 'react'
import { Section } from '@/components/layout/Section'
import type { RosterLeader } from '@/lib/types'
import { NumberTile } from './NumberTile'

function LeaderBody({ l }: { l: RosterLeader }) {
  return (
    <>
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">{l.label}</span>
      <span className="mt-1 font-display text-4xl leading-none font-black text-ink-0 tabular">{l.display}</span>
      <span className="mt-3 flex min-w-0 items-center gap-2">
        <NumberTile jersey={l.jersey} />
        <span className="min-w-0">
          <span className="line-clamp-2 block text-sm leading-tight font-semibold break-words text-ink-0">{l.name}</span>
          <span className="block truncate text-xs text-ink-2">{l.onRoster ? (l.position ?? '') : 'No longer on the roster'}</span>
        </span>
      </span>
    </>
  )
}

/**
 * "Team leaders": horizontal cards (stat, big value, number tile + name). Tapping one opens the player.
 * Cards are sized so the next one peeks in at the edge, and the right edge fades while there is more to
 * swipe to, so it reads as a row you can scroll. Dots under the row show where you are.
 */
export function LeadersStrip({ leaders, season, onOpen }: { leaders: RosterLeader[]; season: number | null; onOpen: (id: string) => void }) {
  const ref = useRef<HTMLUListElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const max = el.scrollWidth - el.clientWidth
      setAtStart(el.scrollLeft <= 4)
      setAtEnd(el.scrollLeft >= max - 4)
      const first = el.firstElementChild as HTMLElement | null
      const step = first ? first.offsetWidth + 12 : 1
      setActive(el.scrollLeft >= max - 4 ? leaders.length - 1 : Math.round(el.scrollLeft / step))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [leaders.length])

  if (!leaders.length) return null
  const card = 'flex h-full w-full flex-col rounded-card border border-line bg-bg-1 p-3 text-left shadow-card'
  const fade = 'pointer-events-none absolute inset-y-0 w-10 from-bg-0 to-transparent transition-opacity duration-200 motion-reduce:transition-none'
  return (
    <Section title="Team leaders" action={season ? <span className="text-xs text-ink-2">{season} regular season</span> : null}>
      <div className="relative -mx-4 sm:mx-0">
        <ul
          ref={ref}
          aria-label={`Team leaders, ${leaders.length} categories. Swipe for more.`}
          className="flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {leaders.map((l) => (
            <li key={l.category} className="w-[min(10.5rem,40vw)] shrink-0 snap-start">
              {l.onRoster ? (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => onOpen(l.playerId)}
                  className={`${card} press hover:border-stripe/50 focus-visible:border-stripe`}
                >
                  <LeaderBody l={l} />
                </button>
              ) : (
                <div className={card}>
                  <LeaderBody l={l} />
                </div>
              )}
            </li>
          ))}
        </ul>
        <div aria-hidden="true" className={`${fade} left-0 bg-gradient-to-r ${atStart ? 'opacity-0' : 'opacity-100'}`} />
        <div aria-hidden="true" className={`${fade} right-0 bg-gradient-to-l ${atEnd ? 'opacity-0' : 'opacity-100'}`} />
      </div>
      {leaders.length > 2 ? (
        <div aria-hidden="true" className="mt-2.5 flex justify-center gap-1.5">
          {leaders.map((l, i) => (
            <span
              key={l.category}
              className={`h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${i === active ? 'w-4 bg-stripe' : 'w-1.5 bg-ink-2/40'}`}
            />
          ))}
        </div>
      ) : null}
    </Section>
  )
}
