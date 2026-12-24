import { Heart } from 'lucide-react'
import { TIP_NOTE, TIP_TIERS } from '@/lib/config'
import { liveTiers } from './tips'

/** The three tip amounts (Stripe Payment Links, new tab) and the note that tips unlock nothing. */
export function TipTiers({ onPick }: { onPick?: () => void }) {
  const ready = new Set(liveTiers().map((t) => t.amount))
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {TIP_TIERS.map((t) => {
          const live = ready.has(t.amount)
          const body = (
            <>
              <span className="font-display text-3xl font-black tabular text-stripe">${t.amount}</span>
              <span className="text-sm font-semibold text-ink-0 sm:text-base">{t.name}</span>
              <span className="text-xs text-ink-2">{live ? t.blurb : 'Link not set yet'}</span>
            </>
          )
          const box = 'flex h-full min-h-11 flex-col items-center gap-0.5 rounded-card border px-1.5 py-3 text-center sm:px-3'
          return (
            <li key={t.amount}>
              {live ? (
                <a
                  href={t.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onPick}
                  className={`${box} border-line bg-bg-1 hover:border-stripe focus-visible:border-stripe`}
                  aria-label={`Tip $${t.amount}, ${t.name}. Opens Stripe checkout in a new tab`}
                >
                  {body}
                </a>
              ) : (
                <div className={`${box} border-dashed border-line opacity-60`} aria-disabled="true">
                  {body}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-ink-2">
        <Heart aria-hidden="true" className="mt-px size-3.5 shrink-0 text-stripe" />
        <span>One-time and optional, with secure checkout by Stripe. {TIP_NOTE}</span>
      </p>
    </>
  )
}
