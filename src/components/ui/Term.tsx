import { useCallback, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { glossaryEntry, type GlossaryId } from '@/lib/glossary'
import { cn } from '@/lib/cn'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useSimpleMode } from '@/store/settings'
import { Sheet } from './Sheet'

export interface TermProps {
  id: GlossaryId
  /** Visible text; defaults to the glossary term. */
  children?: ReactNode
  className?: string
}

/**
 * Football jargon with a tap-to-explain definition in "New to football" mode: a dotted underline
 * on a real <button>; the definition opens in a bottom sheet (native modal <dialog>: focus moves
 * into it, Escape or the backdrop closes, focus returns here). With the mode off it renders the
 * plain text, unchanged. Never place one inside a link, a button or a <summary>.
 */
export function Term({ id, children, className }: TermProps) {
  const simple = useSimpleMode()
  const team = useMyTeam()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    btn.current?.focus()
  }, [])
  const entry = glossaryEntry(id, team)
  const text = children ?? entry.term
  if (!simple) return <>{text}</>
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          'cursor-help rounded-sm text-inherit [text-transform:inherit] underline decoration-current/60 decoration-dotted decoration-[1.5px] underline-offset-[3px] hover:decoration-stripe focus-visible:outline-2 focus-visible:outline-stripe',
          className,
        )}
      >
        {text}
        <span className="sr-only"> (explain)</span>
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <Sheet open onClose={close} title={entry.term}>
              <p className="text-base text-ink-0">{entry.definition}</p>
              <Link
                to="/learn"
                onClick={() => setOpen(false)}
                className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade"
              >
                More in Football 101 <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </Sheet>,
            document.body,
          )
        : null}
    </>
  )
}

/**
 * A sentence with the first occurrence of each listed phrase wrapped in <Term>, e.g.
 * <TermText text="Bengals have the ball in the red zone" terms={{ 'red zone': 'red-zone' }} />.
 * Matching is case-sensitive; phrases that do not appear are ignored.
 */
export function TermText({ text, terms }: { text: string; terms: Partial<Record<string, GlossaryId>> }) {
  const hits: { at: number; phrase: string; id: GlossaryId }[] = []
  for (const [phrase, id] of Object.entries(terms)) {
    if (!id) continue
    const at = text.indexOf(phrase)
    if (at >= 0 && !hits.some((h) => at < h.at + h.phrase.length && h.at < at + phrase.length)) hits.push({ at, phrase, id })
  }
  if (!hits.length) return <>{text}</>
  hits.sort((a, b) => a.at - b.at)
  const out: ReactNode[] = []
  let i = 0
  for (const h of hits) {
    if (h.at > i) out.push(text.slice(i, h.at))
    out.push(
      <Term key={h.at} id={h.id}>
        {h.phrase}
      </Term>,
    )
    i = h.at + h.phrase.length
  }
  if (i < text.length) out.push(text.slice(i))
  return <>{out}</>
}
