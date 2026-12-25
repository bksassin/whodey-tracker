import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { PageHeader } from '@/components/layout/PageHeader'
import { LocationCard } from '@/components/settings/LocationCard'
import { RegionCard } from '@/components/settings/RegionCard'
import { AlertsCard } from '@/components/settings/AlertsCard'
import { useRegion } from '@/store/settings'
import { TimeZoneCard } from '@/components/settings/TimeZoneCard'
import { DataPrivacyCard } from '@/components/settings/DataPrivacyCard'
import { TestDataCard, isFixtureHost } from '@/components/settings/TestDataCard'
import { TeamCard } from '@/components/settings/TeamCard'
import { isNative } from '@/lib/native'
import { SimpleModeCard } from '@/components/settings/SimpleModeCard'

export default function Settings() {
  useDocumentTitle(pageTitle('Settings'))
  const region = useRegion()
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Your preferences" title="Settings" description={isNative() ? 'Everything here is saved only on this phone.' : 'Everything here is saved only in this browser.'} />
      <div className="space-y-4">
        <TeamCard />
        <SimpleModeCard />
        {region === 'us' ? <LocationCard /> : null}
        <TimeZoneCard />
        <RegionCard />
        <AlertsCard />
        <DataPrivacyCard />
        {isFixtureHost(typeof window !== 'undefined' ? window.location.hostname : '') ? <TestDataCard /> : null}
      </div>
    </div>
  )
}
