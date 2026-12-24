import { TeamPicker } from '@/components/team/TeamPicker'
import { AppIcon } from '@/components/ui/AppIcon'
import { APP_NAME } from '@/lib/config'
import { useSettings } from '@/store/settings'

/**
 * The first screen until a team is picked, in place of the whole app: there is no default team to
 * fall back on, so there is no way to close it. Picking starts the how-to (WelcomeSheet).
 */
export default function TeamGate() {
  const pick = (teamId: string) => {
    window.scrollTo(0, 0)
    try {
      useSettings.getState().set({ teamId, welcomed: false })
    } catch {
      /* storage unavailable: the pick still counts until the app closes */
    }
  }
  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg px-4 pt-safe pb-safe">
      <div className="pt-8 pb-8">
        <AppIcon size={56} />
        <h1 className="mt-4 font-display text-4xl leading-none font-black uppercase tracking-tight text-ink-0">Pick your team</h1>
        <p className="mt-2 mb-4 text-sm text-ink-1">
          All of {APP_NAME} follows the team you pick: scores, schedule, standings, news and alerts. You can change it any time.
        </p>
        <TeamPicker onPick={(t) => pick(t.id)} />
        <p className="mt-6 text-xs text-ink-2">Independent fan app. Not affiliated with the NFL or any team. Team logos belong to their teams.</p>
      </div>
    </main>
  )
}
