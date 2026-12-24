import { Link } from '@tanstack/react-router'
import { Bell, CheckCircle2, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react'
import { AppIcon } from '@/components/ui/AppIcon'
import { Button } from '@/components/ui/Button'
import { useInstall } from '@/lib/install'

/** Link to the Game alerts card in Settings. */
function AlertsLink({ installed }: { installed: boolean }) {
  return (
    <Link to="/settings" hash="alerts" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-stripe underline-offset-4 hover:underline press-fade">
      <Bell aria-hidden="true" className="size-4" />
      {installed ? 'Turn on game alerts' : 'Installed? Turn on game alerts'}
    </Link>
  )
}

/** "Get the app": one-tap install where the browser offers it, otherwise short steps for this phone. */
export function InstallCard() {
  const { canPrompt, installed, platform, install } = useInstall()

  if (installed) {
    return (
      <div className="flex flex-wrap items-center gap-x-4">
        <p className="flex min-h-11 items-center gap-2 text-sm text-ink-0">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-win" />
          You're using the installed app.
        </p>
        <AlertsLink installed />
      </div>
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
      <div className="flex items-start gap-3">
        <AppIcon size={48} />
        <p className="min-w-0 text-sm text-ink-1">
          Add it to your home screen. It opens full screen like a regular app, works offline and stays free. The icon uses your team's colors, so pick your team first.
        </p>
      </div>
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
      <div className="mt-1">
        <AlertsLink installed={false} />
      </div>
    </div>
  )
}
