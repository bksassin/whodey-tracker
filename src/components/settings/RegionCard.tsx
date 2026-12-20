import { useId } from 'react'
import { Card, SegmentedControl } from '@/components/ui'
import { regionFromTimeZone, type RegionSetting, type UnitsSetting } from '@/lib/region'
import { deviceTimeZone } from '@/lib/time'
import { useRegion, useSettings } from '@/store/settings'

const REGION_WORDS = { us: 'US', intl: 'Outside US' } as const
const UNIT_WORDS = { imperial: '°F, mph', metric: '°C, km/h' } as const

/** Region (US TV listings or international watch info) and weather units. */
export function RegionCard() {
  const id = useId()
  const region = useSettings((s) => s.region)
  const units = useSettings((s) => s.units)
  const set = useSettings((s) => s.set)
  const detected = regionFromTimeZone(deviceTimeZone())
  const resolved = useRegion()
  const autoUnits = resolved === 'us' ? 'imperial' : 'metric'

  return (
    <Card aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Region &amp; units
      </h2>
      <p className="mt-0.5 text-sm text-ink-1">Outside the US, Where to watch shows international options.</p>
      <SegmentedControl<RegionSetting>
        label="Region"
        className="mt-3 flex w-full"
        value={region}
        onChange={(v) => set({ region: v })}
        options={[
          { value: 'auto', label: `Auto (${REGION_WORDS[detected]})` },
          { value: 'us', label: 'US' },
          { value: 'intl', label: 'Outside US' },
        ]}
      />
      <SegmentedControl<UnitsSetting>
        label="Weather units"
        className="mt-2 flex w-full"
        value={units}
        onChange={(v) => set({ units: v })}
        options={[
          { value: 'auto', label: `Auto (${UNIT_WORDS[autoUnits]})` },
          { value: 'imperial', label: UNIT_WORDS.imperial },
          { value: 'metric', label: UNIT_WORDS.metric },
        ]}
      />
    </Card>
  )
}
