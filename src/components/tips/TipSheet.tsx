import { Heart } from 'lucide-react'
import { Sheet } from '@/components/ui'
import { APP_NAME, TIP_TIERS } from '@/lib/config'
import { useTipSheet } from '@/store/ui'
import { liveTiers } from './tips'

/** "Support the app": one-time tips through Stripe Payment Links, opened in a new tab. */
export default function TipSheet() {
  const open = useTipSheet((s) => s.open)
  const hide = useTipSheet((s) => s.hide)
  const ready = new Set(liveTiers().map((t) => t.amount))

  return (
    <Sheet
      open={open}
      onClose={hide}
      title="Support the app"
      description={`${APP_NAME} is free, with no ads and no account. If it makes your Sundays better, a tip helps keep it that way.`}
    >
      <ul className="grid grid-cols-3 gap-2">
        {TIP_TIERS.map((t) => {
          const live = ready.has(t.amount)
          const body = (
            <>
              <span className="font-display text-3xl font-black tabular text-stripe">${t.amount}</span>
              <span className="font-semibold text-ink-0">{t.name}</span>
              <span className="text-xs text-ink-2">{live ? t.blurb : 'Link not set yet'}</span>
            </>
          )
          const box = 'flex min-h-11 flex-col items-center gap-0.5 rounded-card border px-3 py-3 text-center'
          return (
            <li key={t.amount}>
              {live ? (
                <a
                  href={t.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={hide}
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
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-2">
        <Heart aria-hidden="true" className="size-3.5 shrink-0 text-stripe" />
        One-time and optional. Secure checkout by Stripe. Tips don't unlock anything.
      </p>
    </Sheet>
  )
}
