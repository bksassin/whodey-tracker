import { Link } from '@tanstack/react-router'
import { MapPinOff } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { buttonStyles } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'

export default function NotFound() {
  return (
    <>
      <PageHeader title="Not found" eyebrow="404" />
      <EmptyState
        icon={MapPinOff}
        title="Out of bounds"
        action={
          <Link to="/" className={buttonStyles('primary')}>
            Back to Home
          </Link>
        }
      >
        That page doesn't exist.
      </EmptyState>
    </>
  )
}
