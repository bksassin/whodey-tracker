import { PageHeader } from '@/components/layout/PageHeader'
import { LocationCard } from '@/components/settings/LocationCard'
import { TimeZoneCard } from '@/components/settings/TimeZoneCard'
import { DataPrivacyCard } from '@/components/settings/DataPrivacyCard'
import { TestDataCard } from '@/components/settings/TestDataCard'

export default function Settings() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Location & time" title="Settings" description="Everything here is saved only in this browser." />
      <div className="space-y-4">
        <LocationCard />
        <TimeZoneCard />
        <DataPrivacyCard />
        <TestDataCard />
      </div>
    </div>
  )
}
