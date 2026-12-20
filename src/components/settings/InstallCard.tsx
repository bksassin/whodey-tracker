import { CheckCircle2, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useInstall } from '@/lib/install'

/** "Get the app": one-tap install where the browser offers it, otherwise short steps for this phone. */
export function InstallCard() {
  const { canPrompt, installed, platform, install } = useInstall()

  if (installed) {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-0">
        <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-win" />
        You're using the installed app.
      </p>
    )
  }

  const android = (
    <p className="flex flex-wrap items-center gap-x-1 text-sm text-ink-1">
      <span className="font-semibold text-ink-0">Android:</span> in Chrome, tap
      <EllipsisVertical aria-label="the menu" className="size-4 text-ink-0" />
      then <span className="text-ink-0">Install app</span> (or Add to Home screen).
    </p>
  )
  const ios = (
    <p className="flex flex-wrap items-center gap-x-1 text-sm text-ink-1">
      <span className="font-semibold text-ink-0">iPhone:</span> in Safari, tap
      <Share aria-label="Share" className="size-4 text-ink-0" />
      then <SquarePlus aria-hidden="true" className="size-4 text-ink-0" />
      <span className="text-ink-0">Add to Home Screen</span>.
    </p>
  )

  return (
    <div>
      <p className="text-sm text-ink-1">Add it to your home screen. It opens full screen like a regular app, works offline and stays free.</p>
      {canPrompt ? (
        <Button variant="primary" className="mt-3" onClick={() => void install()}>
          <Download aria-hidden="true" className="size-4" />
          Install the app
        </Button>
      ) : (
        <div className="mt-2 space-y-1.5">
          {platform === 'ios' ? ios : platform === 'android' ? android : (
            <>
              {android}
              {ios}
            </>
          )}
        </div>
      )}
    </div>
  )
}
