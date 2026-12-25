import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, Share2 } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { APP_NAME } from '@/lib/config'
import { Card } from '@/components/ui/Card'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { cn } from '@/lib/cn'
import { useMyTeam } from '@/hooks/useMyTeam'
import { isNative } from '@/lib/native'
import { useSettings } from '@/store/settings'
import { ADS_CONFIG, activeProvider, forTeam, type PlacementId } from './config'
import { useAdConsent } from './consent'
import { useHostAdPrefs } from './host'
import { loadProviderScript } from './loader'
import { shouldRender } from './visibility'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

export interface AdSlotProps {
  placement: PlacementId
  className?: string
}

/**
 * A reserved ad/sponsor box. Renders nothing when the slot is disabled, the provider is 'none',
 * `?ads=off` is set, reduced data is on, or the user turned the slot off. Otherwise it reserves
 * the configured height (no layout shift) and shows the house card or a network container.
 */
export function AdSlot({ placement, className }: AdSlotProps) {
  const cfg = ADS_CONFIG.placements[placement]
  const provider = activeProvider()
  const consent = useAdConsent((s) => s.status)
  const prefs = useHostAdPrefs()
  const client = ADS_CONFIG.adsense.client
  const slotId = ADS_CONFIG.adsense.slots[placement]

  const visible = shouldRender({
    provider,
    placementEnabled: cfg.enabled,
    userEnabled: prefs.showSponsorSlot,
    reducedData: prefs.reducedData,
    respectReducedData: ADS_CONFIG.respectReducedData,
    consent,
    requireConsent: ADS_CONFIG.requireConsent,
    networkConfigured: Boolean(client && slotId),
  })
  if (!visible) return null

  const style = {
    '--ad-h-m': `${(cfg.sizes.mobile ?? cfg.sizes.desktop)?.[1] ?? 0}px`,
    '--ad-h-d': `${(cfg.sizes.desktop ?? cfg.sizes.mobile)?.[1] ?? 0}px`,
  } as CSSProperties

  return (
    <aside role="complementary" aria-label={cfg.label} data-ad-placement={placement} className={cn('flex flex-col gap-1.5', className)}>
      <span aria-hidden="true" className="px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-2">
        {cfg.label}
      </span>
      <div style={style} className="flex min-h-[var(--ad-h-m)] flex-col lg:min-h-[var(--ad-h-d)]">
        {provider === 'adsense' && client && slotId ? <NetworkUnit client={client} slot={slotId} /> : <HouseCard />}
      </div>
    </aside>
  )
}

/** Who the card talks to: the followed team's fans, or football fans before a team is picked. */
function useFanOf(): string {
  const { name } = useMyTeam().team
  return useSettings((s) => s.teamPicked) ? name : 'football'
}

function HouseCard() {
  const { kind, title, body, href, cta } = ADS_CONFIG.house
  const name = useFanOf()
  if (kind === 'share') return <ShareCard />
  const internal = href.startsWith('/')
  const linkCls = 'mt-2 inline-flex min-h-11 items-center text-sm text-ink-1 underline decoration-line underline-offset-4 hover:text-ink-0 hover:decoration-stripe'
  return (
    <Card padded={false} className="flex flex-1 flex-col justify-center border-dashed p-4 shadow-none">
      <p className="text-sm font-semibold text-ink-1">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-2">{forTeam(body, name)}</p>
      {internal ? (
        <Link to={href as '/'} className={cn(linkCls, 'self-start')}>
          {cta}
        </Link>
      ) : (
        <ExternalLink href={href} className={cn(linkCls, 'self-start')}>
          {cta}
        </ExternalLink>
      )}
    </Card>
  )
}

/** Share-the-app house card: Web Share API where available, otherwise copies the link. Nothing is loaded or tracked. */
function ShareCard() {
  const { title, body, cta, shareUrl, shareText } = ADS_CONFIG.house
  const name = useFanOf()
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  const flash = (s: 'copied' | 'failed') => {
    setState(s)
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), 2000)
  }
  const share = async () => {
    const data = { title: APP_NAME, text: forTeam(shareText, name), url: shareUrl }
    try {
      if (isNative()) return await (await import('../lib/nativeShare')).shareLink(data)
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
        await navigator.share(data)
        return
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(shareUrl)
      flash('copied')
    } catch {
      flash('failed')
    }
  }
  return (
    <Card padded={false} className="flex flex-1 flex-col justify-center p-4 shadow-none">
      <p className="text-sm font-semibold text-ink-1">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-2">{forTeam(body, name)}</p>
      <button
        type="button"
        onClick={share}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-ink-1 underline decoration-line underline-offset-4 hover:text-ink-0 hover:decoration-stripe"
      >
        {state === 'copied' ? <Check aria-hidden="true" className="size-4 text-stripe" /> : <Share2 aria-hidden="true" className="size-4" />}
        {state === 'copied' ? 'Link copied' : state === 'failed' ? shareUrl.replace(/^https:\/\//, '').replace(/\/$/, '') : cta}
      </button>
      <span aria-live="polite" className="sr-only">{state === 'copied' ? 'Link copied to clipboard' : ''}</span>
    </Card>
  )
}

function NetworkUnit({ client, slot }: { client: string; slot: string }) {
  const pushed = useRef(false)
  useEffect(() => {
    if (pushed.current || !loadProviderScript('adsense')) return
    pushed.current = true
    try {
      ;(window.adsbygoogle = window.adsbygoogle ?? []).push({})
    } catch {
      /* network script blocked or not ready; slot stays empty but keeps its height */
    }
  }, [])
  return <ins className="adsbygoogle block flex-1" style={{ display: 'block' }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
}
