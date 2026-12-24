import { useId, useMemo, useState } from 'react'
import { Card, SegmentedControl } from '@/components/ui'
import { useSettings } from '@/store/settings'
import { deviceTimeZone, EASTERN } from '@/lib/time'
import { Toggle } from './Toggle'

type Mode = 'auto' | 'eastern' | 'custom'

export const US_ZONES: { id: string; label: string }[] = [
  { id: 'America/New_York', label: 'Eastern (New York)' },
  { id: 'America/Chicago', label: 'Central (Chicago)' },
  { id: 'America/Denver', label: 'Mountain (Denver)' },
  { id: 'America/Phoenix', label: 'Arizona (Phoenix, no DST)' },
  { id: 'America/Los_Angeles', label: 'Pacific (Los Angeles)' },
  { id: 'America/Anchorage', label: 'Alaska (Anchorage)' },
  { id: 'Pacific/Honolulu', label: 'Hawaii (Honolulu)' },
  { id: 'America/Puerto_Rico', label: 'Atlantic (Puerto Rico)' },
]

function allZones(): string[] {
  try {
    const f = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
    return f ? f('timeZone') : []
  } catch {
    return []
  }
}

function shortName(tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? tz
  } catch {
    return tz
  }
}

export function TimeZoneCard() {
  const id = useId()
  const timeZone = useSettings((s) => s.timeZone)
  const showEastern = useSettings((s) => s.showEastern)
  const set = useSettings((s) => s.set)
  const device = deviceTimeZone()
  const [mode, setMode] = useState<Mode>(timeZone === 'auto' ? 'auto' : timeZone === EASTERN ? 'eastern' : 'custom')
  const others = useMemo(() => {
    const us = new Set(US_ZONES.map((z) => z.id))
    return allZones().filter((z) => !us.has(z))
  }, [])

  const customValue = timeZone === 'auto' ? device : timeZone
  const customKnown = US_ZONES.some((z) => z.id === customValue) || others.includes(customValue)

  const onMode = (m: Mode) => {
    setMode(m)
    if (m === 'auto') set({ timeZone: 'auto' })
    else if (m === 'eastern') set({ timeZone: EASTERN })
    else set({ timeZone: customValue })
  }

  return (
    <Card aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Time zone
      </h2>
      <p className="mt-0.5 text-sm text-ink-1">Kickoff times and game clocks are shown in this zone.</p>
      <SegmentedControl<Mode>
        label="Time zone mode"
        className="mt-3 flex w-full"
        value={mode}
        onChange={onMode}
        options={[
          { value: 'auto', label: `Automatic (${shortName(device)})` },
          { value: 'eastern', label: 'Eastern' },
          { value: 'custom', label: 'Choose…' },
        ]}
      />
      {mode === 'custom' ? (
        <div className="mt-3">
          <label htmlFor={`${id}-sel`} className="block text-sm font-semibold text-ink-0">
            Time zone
          </label>
          <select
            id={`${id}-sel`}
            value={customValue}
            onChange={(e) => set({ timeZone: e.target.value })}
            aria-describedby={`${id}-selhelp`}
            className="mt-1 min-h-11 w-full rounded-card border border-line bg-bg-0 px-3 text-base text-ink-0 focus:border-stripe"
          >
            <optgroup label="United States">
              {US_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </optgroup>
            {!customKnown ? <option value={customValue}>{customValue}</option> : null}
            {others.length ? (
              <optgroup label="Other time zones">
                {others.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, ' ')}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
          <p id={`${id}-selhelp`} className="mt-1 text-xs text-ink-1">
            Currently {shortName(customValue)}. Your device zone is {device.replace(/_/g, ' ')}.
          </p>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-1">
          Showing times in {(mode === 'auto' ? device : EASTERN).replace(/_/g, ' ')} ({shortName(mode === 'auto' ? device : EASTERN)}).
        </p>
      )}
      <div className="mt-4 border-t border-line pt-3">
        <Toggle
          label="Also show Eastern Time"
          description="Adds the ET kickoff next to your local time. The NFL and most TV listings use Eastern."
          checked={showEastern}
          onChange={(v) => set({ showEastern: v })}
        />
      </div>
    </Card>
  )
}
