import { useEffect, useRef, useState } from 'react'
import { Check, Share2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { isNative } from '@/lib/native'

/** Clipboard API can be refused (unfocused page, older WebViews): fall back to execCommand. */
function legacyCopy(text: string): boolean {
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.setAttribute('readonly', '')
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    el.remove()
    return ok
  } catch {
    return false
  }
}

/**
 * Icon button that shares a page (Web Share API) or copies its link, flashing "Link copied".
 * Same pattern as the share-the-app house card in src/ads/AdSlot.tsx.
 */
export function ShareButton({ title, text, url, label = 'Share', className }: { title: string; text: string; url: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current) }, [])
  const flash = (s: 'copied' | 'failed') => {
    setState(s)
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState('idle'), 2000)
  }
  const share = async () => {
    const data = { title, text, url }
    try {
      if (isNative()) return await (await import('@/lib/nativeShare')).shareLink(data)
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
        await navigator.share(data)
        return
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      flash('copied')
    } catch {
      flash(legacyCopy(url) ? 'copied' : 'failed')
    }
  }
  return (
    <span className={cn('inline-flex items-center', className)}>
      {state !== 'idle' ? (
        <span className="mr-1 text-xs font-semibold text-ink-1">{state === 'copied' ? 'Link copied' : "Couldn't copy"}</span>
      ) : null}
      <button
        type="button"
        onClick={share}
        aria-label={label}
        title={label}
        className="press -my-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-1 hover:bg-bg-2 hover:text-ink-0"
      >
        {state === 'copied' ? <Check aria-hidden="true" className="size-5 text-stripe" /> : <Share2 aria-hidden="true" className="size-5" />}
      </button>
      <span aria-live="polite" className="sr-only">{state === 'copied' ? 'Link copied to clipboard' : ''}</span>
    </span>
  )
}
