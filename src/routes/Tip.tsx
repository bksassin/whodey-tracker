import { Card } from '@/components/ui/Card'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { PageHeader } from '@/components/layout/PageHeader'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { APP_NAME, DEVELOPER, TIP_PAGE_URL } from '@/lib/config'
import { TipTiers } from '@/components/tips/TipTiers'
import { tipsVisible } from '@/components/tips/tips'

/**
 * /tip: the page the Android app's "Tip the developer" row opens in the phone's browser.
 * Where tips aren't shown (inside the Android app), it only points to this page on the website.
 */
export default function Tip() {
  useDocumentTitle(pageTitle('Tip the developer'))
  const show = tipsVisible()
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        eyebrow="Optional"
        title="Tip the developer"
        description={`${APP_NAME} is a free fan project with no ads and no account, made by ${DEVELOPER.name}. If it makes your Sundays better, you can leave a tip.`}
      />
      <Card>
        {show ? (
          <TipTiers />
        ) : (
          <p className="text-sm text-ink-1">
            Tips are on the website: <ExternalLink href={TIP_PAGE_URL}>{TIP_PAGE_URL.replace('https://', '')}</ExternalLink>
          </p>
        )}
      </Card>
    </div>
  )
}
