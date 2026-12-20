// CORS for /api/*: only the Android app (Capacitor WebView, origin https://localhost) may call
// the API cross-origin. The website itself is same-origin and needs none of this.
//
// Caching: Firebase Hosting's CDN caches public GET /api answers and honours `Vary` (its cache key
// is host + path + query + the request headers named in Vary). Every /api answer therefore carries
// `Vary: Origin`, including the ones WITHOUT CORS headers: otherwise a copy cached for a website
// visitor (no Origin header) could be served to the app, which would then fail the CORS check
// until it expires. The same goes for the WebView's own HTTP cache.
import type { MiddlewareHandler } from 'hono'

export const CORS_ORIGINS: readonly string[] = ['https://localhost']
const ALLOW_METHODS = 'GET, POST, OPTIONS'
const ALLOW_HEADERS = 'content-type'
const MAX_AGE = '86400'

function addVaryOrigin(h: Headers) {
  const v = h.get('vary')
  if (!v) h.set('vary', 'Origin')
  else if (!v.split(',').some((p) => { const t = p.trim().toLowerCase(); return t === 'origin' || t === '*' })) h.set('vary', `${v}, Origin`)
}

export const apiCors: MiddlewareHandler = async (c, next) => {
  const origin = c.req.header('origin')
  const allowed = !!origin && CORS_ORIGINS.includes(origin)
  // Preflight from the app: answer here, before any route, the JSON content-type check or the
  // POST rate limit (preflights never count against it). Other origins fall through unchanged.
  if (allowed && c.req.method === 'OPTIONS' && c.req.header('access-control-request-method')) {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': ALLOW_METHODS,
        'access-control-allow-headers': ALLOW_HEADERS,
        'access-control-max-age': MAX_AGE,
        'cache-control': 'no-store',
        vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
      },
    })
  }
  await next()
  let h = c.res.headers
  try {
    addVaryOrigin(h)
  } catch {
    // Immutable headers (a passed-through fetch response): copy once, then edit.
    c.res = new Response(c.res.body, c.res)
    h = c.res.headers
    addVaryOrigin(h)
  }
  if (allowed) h.set('access-control-allow-origin', origin)
}
