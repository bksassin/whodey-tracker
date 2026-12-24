/* First Down: game alert handlers, loaded into the Workbox service worker with
 * importScripts('push-sw.js') (see workbox.importScripts in vite.config.ts). Plain JS, no imports.
 * Payload: { kind: 'pregame'|'score'|'halftime'|'close'|'final'|'test', title, body, tag, url, renotify, icon }. */
/* eslint-disable no-restricted-globals */
'use strict'

const ALERT_ICON = '/icons/icon-192.png'
const ALERT_BADGE = '/icons/badge-96.png'
const ALERT_FALLBACK_TITLE = 'First Down'

function alertPayload(event) {
  if (!event.data) return {}
  try {
    const data = event.data.json()
    return data && typeof data === 'object' ? data : {}
  } catch (_) {
    try {
      const text = event.data.text()
      return text ? { body: String(text) } : {}
    } catch (_e) {
      return {}
    }
  }
}

function sameOriginUrl(raw) {
  try {
    const url = new URL(typeof raw === 'string' && raw ? raw : '/', self.location.origin)
    return url.origin === self.location.origin ? url.href : new URL('/', self.location.origin).href
  } catch (_) {
    return new URL('/', self.location.origin).href
  }
}

self.addEventListener('push', (event) => {
  const data = alertPayload(event)
  const title = typeof data.title === 'string' && data.title ? data.title : ALERT_FALLBACK_TITLE
  const tag = typeof data.tag === 'string' && data.tag ? data.tag : undefined
  const options = {
    body: typeof data.body === 'string' ? data.body : '',
    // The followed team's icon, only ever one of our own files.
    icon: typeof data.icon === 'string' && /^\/icons\/teams\/[a-z]+-192\.png$/.test(data.icon) ? data.icon : ALERT_ICON,
    badge: ALERT_BADGE,
    data: { url: sameOriginUrl(data.url), kind: typeof data.kind === 'string' ? data.kind : null },
  }
  if (tag) {
    options.tag = tag
    // renotify without a tag throws in Chrome.
    options.renotify = data.renotify === true
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = sameOriginUrl(event.notification.data && event.notification.data.url)
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((c) => {
        try {
          return new URL(c.url).origin === self.location.origin
        } catch (_) {
          return false
        }
      })
      if (open) {
        let client = open
        try {
          client = (await open.focus()) || open
        } catch (_) {
          /* focus can fail without a user gesture; still try to navigate */
        }
        if (client.url === target) return
        try {
          // navigate() only works on windows this worker controls.
          if (await client.navigate(target)) return
        } catch (_) {
          /* fall through to a new window */
        }
      }
      if (self.clients.openWindow) await self.clients.openWindow(target)
    })(),
  )
})
