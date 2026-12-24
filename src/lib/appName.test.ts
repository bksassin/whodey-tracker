// The app's name and address in the files that can't import config.ts, and no leftovers of the old name.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_NAME, SITE_URL } from './config'

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

describe('app name', () => {
  it('is the same in the page, the install manifest and the alert handler', () => {
    const html = read('index.html')
    expect(html).toContain(`<title>${APP_NAME}</title>`)
    expect(html).toContain(`name="apple-mobile-web-app-title" content="${APP_NAME}"`)
    expect(html).toContain(`property="og:url" content="${SITE_URL}/"`)
    expect(html).toContain(`property="og:image" content="${SITE_URL}/icons/`)
    const vite = read('vite.config.ts')
    expect(vite).toContain(`        name: '${APP_NAME}',`)
    expect(vite).toContain(`short_name: '${APP_NAME}'`)
    expect(read('public/push-sw.js')).toContain(`ALERT_FALLBACK_TITLE = '${APP_NAME}'`)
    expect(read('worker/push/webpush.ts')).toContain(`DEFAULT_VAPID_SUBJECT = '${SITE_URL}/'`)
  })

  it('leaves no old name or address where people could see it', () => {
    // Internal names, never shown: calendar event ids and saved-setting keys (kept on purpose), a cache prefix.
    const ALLOWED = ['src/lib/ics.ts', 'src/routes/Standings.tsx', 'worker/cache.ts']
    const files = (d: string): string[] =>
      readdirSync(d).flatMap((f) => {
        const p = join(d, f)
        return statSync(p).isDirectory() ? files(p) : /\.(tsx?|js|json|css|svg)$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : []
      })
    const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
    const hits = [...['src', 'worker', 'public', 'functions/src'].flatMap((d) => files(join(process.cwd(), d))), join(process.cwd(), 'index.html'), join(process.cwd(), 'vite.config.ts')]
      .filter((p) => /who ?dey|whodey|cincinnati bengals fan|WHO DEY/i.test(noComments(readFileSync(p, 'utf8'))))
      .map((p) => relative(process.cwd(), p).split(sep).join('/'))
      .filter((p) => !ALLOWED.includes(p))
    expect(hits).toEqual([])
  })
})
