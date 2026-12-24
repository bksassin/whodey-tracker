import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { buttonStyles } from '@/components/ui/Button'
import { unofficialNotice } from '@/lib/config'
import { useMyTeam } from '@/hooks/useMyTeam'

/**
 * Friendly crash card shown inside the AppShell, so navigation keeps working.
 * "Go home" is a plain link (full navigation) on purpose: it also clears any broken in-memory state.
 */
export function ErrorCard({ title = 'Something went wrong', onReset }: { title?: string; onReset?: () => void }) {
  const team = useMyTeam().team
  return (
    <Card role="alert" aria-labelledby="app-error-title" className="mx-auto max-w-xl">
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-1 size-5 shrink-0 text-loss" />
        <div className="min-w-0">
          <h1 id="app-error-title" className="font-display text-2xl font-black uppercase">
            {title}
          </h1>
          <p className="mt-2 text-sm text-ink-1">
            This page hit an unexpected problem, possibly bad data from our server. Reloading usually fixes it.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={buttonStyles('primary')} onClick={() => window.location.reload()}>
              Reload
            </button>
            {onReset ? (
              <button type="button" className={buttonStyles('secondary')} onClick={onReset}>
                Try again
              </button>
            ) : null}
            <a href="/" className={buttonStyles('secondary')}>
              Go home
            </a>
          </div>
          <p className="mt-4 text-xs text-ink-2">{unofficialNotice(team.displayName)}</p>
        </div>
      </div>
    </Card>
  )
}

interface BoundaryProps {
  children: ReactNode
}
interface BoundaryState {
  error: unknown
}

/** Catches render errors in route content; the shell (header, nav, footer) stays usable. */
export class RouteErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[app] route render error', error, info.componentStack)
  }

  render() {
    if (this.state.error) return <ErrorCard onReset={() => this.setState({ error: null })} />
    return this.props.children
  }
}
