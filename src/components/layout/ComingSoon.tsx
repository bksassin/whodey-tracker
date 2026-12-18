import { Hammer } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from './PageHeader'

/** Temporary placeholder body for routes that land in the next milestone. */
export function ComingSoon({ title, eyebrow, note }: { title: string; eyebrow?: string; note?: string }) {
  return (
    <>
      <PageHeader title={title} eyebrow={eyebrow} />
      <EmptyState icon={Hammer} title="Coming in the next milestone">
        {note ?? 'This screen is being built. The design system and navigation are in place.'}
      </EmptyState>
    </>
  )
}
