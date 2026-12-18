import { ADS_CONFIG, adsOffThisSession, type AdProvider } from './config'
import { useAdConsent } from './consent'

const ADSENSE_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'
let injected = false

/**
 * Lazily injects the network script. No-op unless provider is 'adsense', consent is granted,
 * a client id is configured, `?ads=off` is not set and no `?sim=` test fixture is active.
 * Idempotent. Returns true if the script is (now) on the page.
 */
export function loadProviderScript(provider: AdProvider): boolean {
  if (typeof document === 'undefined' || provider !== 'adsense') return false
  const client = ADS_CONFIG.adsense.client
  if (!client) return false
  if (useAdConsent.getState().status !== 'granted') return false
  if (adsOffThisSession()) return false
  if (new URLSearchParams(window.location.search).has('sim')) return false
  if (injected || document.querySelector(`script[src^="${ADSENSE_SRC}"]`)) return (injected = true)
  const s = document.createElement('script')
  s.async = true
  s.src = `${ADSENSE_SRC}?client=${encodeURIComponent(client)}`
  s.crossOrigin = 'anonymous'
  document.head.appendChild(s)
  injected = true
  return true
}
