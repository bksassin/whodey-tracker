import { Link } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/layout/PageHeader'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'

/** Where Stripe sends you after a tip (each Payment Link's after-payment redirect). */
export default function Thanks() {
  useDocumentTitle(pageTitle('Thanks'))
  return (
    <>
      <PageHeader title="Thank you" />
      <Card className="text-center">
        <Heart aria-hidden="true" className="mx-auto size-10 fill-stripe text-stripe" />
        <p className="mt-3 font-display text-2xl font-black uppercase tracking-tight">Thanks for the tip</p>
        <p className="mt-1 text-sm text-ink-1">It goes straight into keeping the app free and ad-free. Stripe emails your receipt.</p>
        <Link to="/" className="mt-4 inline-flex min-h-11 items-center rounded-chip bg-stripe px-5 font-semibold text-bg-0 hover:brightness-110">
          Back to the app
        </Link>
      </Card>
    </>
  )
}
