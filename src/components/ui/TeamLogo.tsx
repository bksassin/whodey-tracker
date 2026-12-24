import { useState } from 'react'
import { teamLogoUrl } from '@/lib/teamLogo'
import { useSettings } from '@/store/settings'

/** The team's logo to load, and whether it did. `src` is null when logos are off, unknown, failed or in Reduced data mode. */
export function useTeamLogo(abbr: string) {
  const reducedData = useSettings((s) => s.reducedData)
  const url = reducedData ? null : teamLogoUrl(abbr)
  const [failed, setFailed] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<string | null>(null)
  return { src: url && failed !== url ? url : null, loaded: loaded === url, onLoad: () => setLoaded(url), onError: () => setFailed(url) }
}

/** Just the logo, in a dark circle, next to a big team abbreviation. Decorative; nothing when there is no logo. */
export function TeamLogo({ abbr, size, className = '' }: { abbr: string; size: number; className?: string }) {
  const { src, onLoad, onError } = useTeamLogo(abbr)
  if (!src) return null
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-bg-0 ring-1 ring-white/10 ${className}`} style={{ width: size, height: size }}>
      <img src={src} alt="" width={120} height={120} decoding="async" draggable={false} referrerPolicy="no-referrer" onLoad={onLoad} onError={onError} className="size-[72%] object-contain" />
    </span>
  )
}
