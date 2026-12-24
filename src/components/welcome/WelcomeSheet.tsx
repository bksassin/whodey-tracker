import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Bell, BookOpen } from 'lucide-react'
import { Button, Sheet } from '@/components/ui'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useInstall } from '@/lib/install'
import { welcomeSteps } from '@/lib/welcome'
import { useSettings } from '@/store/settings'
import { HowTo } from './HowTo'

/** Saves `patch`; a storage failure never blocks the app (the sheet just closes). */
function save(patch: { welcomed?: boolean; simpleMode?: boolean; teamPicked?: boolean }) {
  try {
    useSettings.getState().set(patch)
  } catch {
    /* storage unavailable */
  }
}

/**
 * First-open welcome (once per device), right after picking a team: how the app works, an optional plain-English
 * mode for fans new to football, and a pointer to game alerts. Closing it any way (X, Esc, backdrop) counts as done.
 */
export default function WelcomeSheet() {
  const [open, setOpen] = useState(true)
  const [index, setIndex] = useState(0)
  const { platform, installed } = useInstall()
  // Fixed when the sheet opens, so installing mid-way can't reshuffle the steps.
  const [steps] = useState(() => welcomeSteps({ platform, installed }))
  const step = steps[index] ?? 'howto'
  const { team } = useMyTeam()
  const navigate = useNavigate()
  const headingId = useId()
  const firstButton = useRef<HTMLButtonElement>(null)
  const moved = useRef(false)

  const finish = useCallback(() => {
    setOpen(false)
    save({ welcomed: true })
  }, [])

  const next = () => {
    if (index + 1 < steps.length) {
      moved.current = true
      setIndex(index + 1)
    } else finish()
  }

  // Moving to the next step keeps focus inside the sheet, on its first choice.
  useEffect(() => {
    if (moved.current) firstButton.current?.focus()
  }, [index])

  const counter =
    steps.length > 1 ? (
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">
        Step {index + 1} of {steps.length}
      </p>
    ) : null

  if (step === 'alerts') {
    return (
      <Sheet
        open={open}
        onClose={finish}
        title="Get game alerts"
        description={`A heads-up before kickoff, every ${team.name} score and the final, even when the app is closed.`}
      >
        {counter}
        <div className="flex items-start gap-3 rounded-card border border-line bg-bg-1 p-3">
          <Bell aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-stripe" />
          <p id={headingId} className="text-sm text-ink-1">
            Turn them on in Settings, where you can pick which ones you get. You will be asked to allow notifications.
          </p>
        </div>
        <div role="group" aria-labelledby={headingId} className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            ref={firstButton}
            block
            onClick={() => {
              finish()
              void navigate({ to: '/settings', hash: 'alerts' })
            }}
          >
            Turn on alerts
          </Button>
          <Button variant="ghost" block onClick={finish}>
            Maybe later
          </Button>
        </div>
      </Sheet>
    )
  }

  if (step === 'howto') {
    return (
      <Sheet open={open} onClose={finish} title={`You're following the ${team.name}`} description="Find this again under More.">
        {counter}
        <HowTo />
        <div className="mt-4 flex flex-col gap-1 sm:flex-row-reverse sm:gap-2">
          <Button block onClick={next}>
            Next
          </Button>
          <Button variant="ghost" block onClick={() => save({ teamPicked: false })}>
            Wrong team? Pick again
          </Button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={finish} title="New to football?" description="You can change this any time in Settings.">
      {counter}
      <div className="rounded-card border border-line bg-bg-1 p-3">
        <h3 id={headingId} className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-ink-0">
          <BookOpen aria-hidden="true" className="size-5 shrink-0 text-stripe" />
          Football help
        </h3>
        <p className="mt-1 text-sm text-ink-1">
          The app can explain what's happening during games, what the standings and odds mean, and what football terms mean.
        </p>
      </div>
      <div role="group" aria-labelledby={headingId} className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
        <Button
          ref={firstButton}
          block
          onClick={() => {
            save({ simpleMode: true })
            next()
          }}
        >
          Yes, explain things
        </Button>
        <Button variant="secondary" block onClick={next}>
          I know the game
        </Button>
      </div>
    </Sheet>
  )
}
