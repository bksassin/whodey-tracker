import { lazy, Suspense, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { Globe, Heart, MapPin } from 'lucide-react'
import { simFixture } from '@/lib/api'
import { APP_NAME } from '@/lib/config'
import { cn } from '@/lib/cn'
import { haptic } from '@/lib/haptics'
import { tabIndexFor } from '@/lib/motion'
import { AdSlot, ConsentBanner } from '@/ads'
import { useRegion, useResolvedTimeZone, useSettings } from '@/store/settings'
import { useHowToSheet, useMarketSheet, useTipSheet } from '@/store/ui'
import { tipsVisible } from '@/components/tips/tips'
import { useOpening } from '@/lib/opening'
import { shouldShowWelcome, storageWorks } from '@/lib/welcome'
import { AppIcon } from '@/components/ui/AppIcon'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { PRIMARY_NAV, SETTINGS_NAV, type NavItem } from './nav'
import { RightRailContext } from './RightRail'
import { OfflineBanner } from './OfflineBanner'
import { ReplayBanner } from './ReplayBanner'
import { UnofficialFooter } from './UnofficialFooter'
import { AlertsKeeper } from './AlertsKeeper'

// Loaded the first time something asks for it (Where to Watch card, header pill); it never opens by itself.
const MarketSheet = lazy(() => import('@/components/settings/OnboardingPrompt'))

const TipSheet = lazy(() => import('@/components/tips/TipSheet'))

const HowToSheet = lazy(() => import('@/components/welcome/HowTo'))

// First-open welcome: its code loads only on a device that hasn't been welcomed yet.
const WelcomeSheet = lazy(() => import('@/components/welcome/WelcomeSheet'))

function WelcomeHost() {
  const welcomed = useSettings((s) => s.welcomed)
  const { pathname } = useLocation()
  const [storageOk] = useState(storageWorks)
  const [active, setActive] = useState(false)
  // The sheet would open on top of the opening animation, so it waits its turn.
  const opened = useOpening((s) => s.done)
  const show = opened && shouldShowWelcome({ welcomed, pathname, storageOk })
  // Stays mounted once shown, so it can close normally (and hand focus back) after it saves welcomed.
  useEffect(() => {
    if (show) setActive(true)
  }, [show])
  if (!active) return null
  return (
    <Suspense fallback={null}>
      <WelcomeSheet />
    </Suspense>
  )
}

function TipSheetHost() {
  const requested = useTipSheet((s) => s.requested)
  if (!requested) return null
  return (
    <Suspense fallback={null}>
      <TipSheet />
    </Suspense>
  )
}

function HowToSheetHost() {
  const requested = useHowToSheet((s) => s.requested)
  if (!requested) return null
  return (
    <Suspense fallback={null}>
      <HowToSheet />
    </Suspense>
  )
}

/** Header heart: opens the Tip the developer sheet. Hidden until a Stripe link is set (shown on local dev). */
function TipButton() {
  const show = useTipSheet((s) => s.show)
  if (!tipsVisible()) return null
  return (
    <button type="button" onClick={show} className={PILL} aria-label="Tip the developer">
      <Heart aria-hidden="true" className="size-3.5 shrink-0 text-stripe" />
      <span aria-hidden="true" className="hidden sm:inline">Support</span>
    </button>
  )
}

function MarketSheetHost() {
  const requested = useMarketSheet((s) => s.requested)
  if (!requested) return null
  return (
    <Suspense fallback={null}>
      <MarketSheet />
    </Suspense>
  )
}

/** Tapping the tab you're already on scrolls to the top (the native iOS/Android pattern, UX audit N3). */
function scrollTopIfActive(e: MouseEvent<HTMLAnchorElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  if (e.currentTarget.getAttribute('aria-current') !== 'page') return
  e.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

export interface AppShellProps {
  children: ReactNode
  /** Red dot on Game Center while a Bengals game is live. */
  liveDot?: boolean
  /** Default right-rail content (desktop xl+). Pages can add more with <RightRail>. */
  rightRail?: ReactNode
}

function tzShort(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(new Date())
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? tz
  } catch {
    return tz
  }
}

function Wordmark({ className, compact = false }: { className?: string; compact?: boolean }) {
  const [first, ...rest] = APP_NAME.split(' ')
  return (
    <Link to="/" className={cn('group inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg', className)} aria-label={`${APP_NAME} home`}>
      <AppIcon size={30} />
      <span
        aria-hidden="true"
        className={cn(
          'font-display leading-none font-black whitespace-nowrap uppercase tracking-tight text-ink-0',
          compact ? 'text-[22px]' : 'text-[24px] min-[400px]:text-[27px]',
        )}
      >
        {first} <span className="text-stripe">{rest.join(' ')}</span>
      </span>
    </Link>
  )
}

const PILL =
  'press inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-chip border border-line bg-bg-1 px-2.5 text-xs text-ink-1 hover:border-ink-2 hover:text-ink-0 sm:gap-1.5 sm:px-3'

function MarketPill() {
  const label = useSettings((s) => s.marketLabel)
  const zip = useSettings((s) => s.zip)
  const showSheet = useMarketSheet((s) => s.show)
  const tz = useResolvedTimeZone()
  const tzLabel = tzShort(tz)
  const region = useRegion()
  if (region === 'intl') {
    // Outside the US there is no TV market to set: show the time zone, open Settings.
    return (
      <Link to="/settings" className={PILL} aria-label={`Outside the US; time zone ${tz}. Open settings`}>
        <Globe aria-hidden="true" className="size-3.5 shrink-0 text-stripe" />
        <span aria-hidden="true" className="tabular">{tzLabel}</span>
      </Link>
    )
  }
  if (!label) {
    // Not set: the pill opens the "Where do you watch?" sheet instead of sending you to Settings.
    return (
      <button type="button" onClick={showSheet} className={PILL} aria-label={`Set your TV market; time zone ${tz}`}>
        <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-stripe" />
        <span aria-hidden="true">Set</span>
        <span aria-hidden="true" className="hidden sm:inline">location</span>
        <span aria-hidden="true" className="hidden text-ink-2 sm:inline">·</span>
        <span aria-hidden="true" className="hidden shrink-0 tabular sm:inline">{tzLabel}</span>
      </button>
    )
  }
  return (
    <Link
      to="/settings"
      className={PILL}
      aria-label={`Broadcast location: ${label}; time zone ${tz}. Open settings`}
    >
      <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-stripe" />
      {/* Mobile: compact short label (ZIP, else the market name). */}
      <span aria-hidden="true" className="max-w-[5.5rem] truncate tabular sm:hidden">{zip ?? label}</span>
      <span aria-hidden="true" className="hidden max-w-[12rem] truncate sm:inline">{label}</span>
      <span aria-hidden="true" className="hidden text-ink-2 sm:inline">·</span>
      <span aria-hidden="true" className="hidden shrink-0 tabular sm:inline">{tzLabel}</span>
    </Link>
  )
}

function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn('absolute size-2 rounded-full bg-live ring-2 ring-bg-1 animate-live-pulse', className)}>
      <span className="sr-only">(live game)</span>
    </span>
  )
}

function onTabClick(e: MouseEvent<HTMLAnchorElement>) {
  haptic('tap')
  scrollTopIfActive(e)
}

function TabLink({ item, liveDot }: { item: NavItem; liveDot: boolean }) {
  const { Icon } = item
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === '/' }}
      onClick={onTabClick}
      aria-label={item.live && liveDot ? `${item.label} (live game)` : item.label}
      className="group relative flex min-h-11 min-w-11 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 text-[11px] leading-none font-medium text-ink-1 transition-colors duration-200 select-none focus-visible:bg-bg-2 focus-visible:-outline-offset-2 aria-[current=page]:text-stripe [-webkit-tap-highlight-color:transparent]"
    >
      {/* Pressed: the icon dips (opacity only under reduced motion). */}
      <span className="relative transition-transform duration-150 ease-out group-active:scale-[0.86] group-active:duration-75 motion-reduce:group-active:scale-100 motion-reduce:group-active:opacity-70">
        <Icon aria-hidden="true" className="size-[22px]" strokeWidth={2} />
        {item.live && liveDot ? <LiveDot className="-top-0.5 -right-1" /> : null}
      </span>
      <span aria-hidden="true">{item.short ?? item.label}</span>
    </Link>
  )
}

const TAB_PATHS = PRIMARY_NAV.map((n) => n.to)

/** One active-tab bar that slides between tabs (instant under reduced motion); hidden off-tab (e.g. a game page). */
function TabIndicator() {
  const { pathname } = useLocation()
  const i = tabIndexFor(pathname, TAB_PATHS)
  const [last, setLast] = useState(i)
  // Off-tab it fades out where it was, so coming back slides from the last tab.
  if (i >= 0 && i !== last) setLast(i)
  const at = i >= 0 ? i : Math.max(0, last)
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 h-[3px] transition-[transform,opacity] duration-300 ease-(--ease-spring)"
      style={{ width: `${100 / TAB_PATHS.length}%`, transform: `translateX(${at * 100}%)`, opacity: i >= 0 ? 1 : 0 }}
    >
      <span className="mx-auto block h-full w-7 rounded-b-full bg-stripe" />
    </span>
  )
}

function RailLink({ item, liveDot }: { item: NavItem; liveDot: boolean }) {
  const { Icon } = item
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === '/' }}
      onClick={scrollTopIfActive}
      className={cn(
        'press group relative flex min-h-11 items-center gap-3 rounded-card px-3 text-sm font-medium text-ink-1 hover:bg-bg-1 hover:text-ink-0',
        'aria-[current=page]:bg-bg-1 aria-[current=page]:text-ink-0 aria-[current=page]:ring-1 aria-[current=page]:ring-line',
      )}
    >
      <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-stripe opacity-0 group-aria-[current=page]:opacity-100" />
      <Icon aria-hidden="true" className="size-5 group-aria-[current=page]:text-stripe" />
      <span>{item.label}</span>
      {item.live && liveDot ? (
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-live">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-live animate-live-pulse" /> LIVE
        </span>
      ) : null}
    </Link>
  )
}

/** Fixture mode (?sim=) must never look like real data (QA M5). */
function SimBanner() {
  const sim = simFixture()
  if (!sim) return null
  return (
    <StatusBanner variant="info" className="mb-4 border-tie/60">
      <strong className="font-semibold text-tie">TEST DATA:</strong> fixture <code className="break-all">{sim}</code>. Not real game data.
    </StatusBanner>
  )
}

export function AppShell({ children, liveDot = false, rightRail }: AppShellProps) {
  const [railEl, setRailEl] = useState<HTMLElement | null>(null)
  return (
    <RightRailContext.Provider value={railEl}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-stripe focus:px-4 focus:py-3 focus:font-semibold focus:text-bg-0"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-bg-0/85 pt-safe backdrop-blur-md [view-transition-name:app-header]">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:px-6">
          <Wordmark className="lg:hidden" />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <TipButton />
            <MarketPill />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1360px] lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6 lg:px-6 xl:grid-cols-[240px_minmax(0,760px)_320px]">
        <nav aria-label="Primary" className="hidden lg:block">
          <div className="sticky top-[calc(56px+env(safe-area-inset-top)+16px)] flex flex-col gap-1 py-4 [view-transition-name:app-rail]">
            <Wordmark className="mb-3 px-3" />
            {PRIMARY_NAV.map((item) => (
              <RailLink key={item.to} item={item} liveDot={liveDot} />
            ))}
            <div className="my-2 h-px bg-line" />
            <RailLink item={SETTINGS_NAV} liveDot={false} />
            <AdSlot placement="rail-bottom" className="mt-4" />
          </div>
        </nav>

        <main id="main" tabIndex={-1} className="min-w-0 px-4 pt-4 pb-tabbar outline-none lg:px-0 lg:pb-10">
          <SimBanner />
          <ReplayBanner />
          <OfflineBanner className="mb-4" />
          {children}
          <AdSlot placement="mobile-bottom" className="mt-10 lg:hidden" />
          <UnofficialFooter className="mt-10 lg:hidden" />
        </main>

        <aside aria-label="Sidebar" className="hidden xl:block">
          <div className="sticky top-[calc(56px+env(safe-area-inset-top)+16px)] flex flex-col gap-4 py-4">
            {rightRail}
            <div ref={setRailEl} className="flex flex-col gap-4 empty:hidden" />
            <AdSlot placement="rail-right" />
            <UnofficialFooter compact />
          </div>
        </aside>
      </div>

      {/* Footer below main for lg (no right rail) */}
      <div className="mx-auto hidden max-w-[1360px] px-6 pb-10 lg:block xl:hidden">
        <div className="lg:ml-[264px]">
          <UnofficialFooter />
        </div>
      </div>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg-1/95 pb-safe backdrop-blur-md [transform:translateZ(0)] [view-transition-name:app-tabbar] lg:hidden"
      >
        <div className="mx-auto max-w-xl pl-safe pr-safe">
          <div className="relative flex h-14 items-stretch">
            {PRIMARY_NAV.map((item) => (
              <TabLink key={item.to} item={item} liveDot={liveDot} />
            ))}
            <TabIndicator />
          </div>
        </div>
      </nav>
      <ConsentBanner />
      <MarketSheetHost />
      <TipSheetHost />
      <HowToSheetHost />
      <WelcomeHost />
      <AlertsKeeper />
    </RightRailContext.Provider>
  )
}
