import { useState } from 'react'
import { readyLogos, teamLogoUrl } from '@/lib/teamLogo'

/** The team's logo to load, and whether it did. `src` is null when logos are off, unknown or failed. */
export function useTeamLogo(abbr: string) {
  const url = teamLogoUrl(abbr)
  const [failed, setFailed] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<string | null>(null)
  const onLoad = () => {
    if (url) readyLogos.add(url)
    setLoaded(url)
  }
  return { src: url && failed !== url ? url : null, loaded: loaded === url || (!!url && readyLogos.has(url)), onLoad, onError: () => setFailed(url) }
}

/** Just the logo, in a dark circle, next to a big team abbreviation. Decorative; nothing when there is no logo. */
export function TeamLogo({ abbr, size, className = '' }: { abbr: string; size: number; className?: string }) {
  const { src, onLoad, onError } = useTeamLogo(abbr)
  if (!src) return null
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-bg-0 ring-1 ring-white/10 ${className}`} style={{ width: size, height: size }}>
      <img src={src} alt="" width={168} height={168} decoding="sync" draggable={false} onLoad={onLoad} onError={onError} className="size-[72%] object-contain" />
    </span>
  )
}
