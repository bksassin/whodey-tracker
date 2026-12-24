// A club's RSS feed → NewsItem[] (every club site uses the same feed format). DOM-free: a small regex parser is enough for this flat feed.
// We keep title, link, pubDate, short description (HTML stripped), guid and the enclosure thumbnail. No body.
import type { ClubSite } from '../../src/lib/clubSites'
import type { NewsImage, NewsItem } from '../../src/lib/types'

function tag(block: string, name: string): string | null {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block)
  if (!m) return null
  return unwrapCdata(m[1]!).trim()
}

/** <enclosure url="…" type="image/…"> or <media:content url="…">: the feed's own thumbnail. */
function imageOf(block: string, credit: string): NewsImage | null {
  const enc = /<enclosure\s[^>]*url="([^"]+)"[^>]*>/i.exec(block)
  const encType = enc ? /type="([^"]+)"/i.exec(enc[0])?.[1] : null
  const media = /<media:(?:content|thumbnail)\s[^>]*url="([^"]+)"/i.exec(block)
  const url = enc && (!encType || encType.startsWith('image/')) ? enc[1] : media?.[1]
  if (!url || !/^https:\/\//.test(url)) return null
  return { url: decodeEntities(url), width: null, height: null, credit }
}

function unwrapCdata(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

export function stripHtml(s: string): string {
  return decodeEntities(s.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

export function newsFromRss(xml: string, club: Pick<ClubSite, 'domain' | 'label'>): NewsItem[] {
  const out: NewsItem[] = []
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
  for (const it of items) {
    const title = tag(it, 'title')
    const link = tag(it, 'link')
    const pub = tag(it, 'pubDate')
    if (!title || !link || !pub) continue
    const t = Date.parse(pub)
    if (Number.isNaN(t)) continue
    const desc = tag(it, 'description')
    const guid = tag(it, 'guid')
    const summary = desc ? stripHtml(desc) : ''
    out.push({
      id: `${club.domain}-${guid ?? link}`,
      title: stripHtml(title),
      summary: summary || null,
      url: decodeEntities(link),
      source: club.domain,
      publishedAt: new Date(t).toISOString(),
      image: imageOf(it, club.label),
    })
  }
  return out
}

/** Merge sources, dedupe by URL (ignoring query/trailing slash), newest first, capped. */
export function mergeNews(lists: NewsItem[][], cap = 30): NewsItem[] {
  const seen = new Set<string>()
  const all: NewsItem[] = []
  for (const item of lists.flat()) {
    const key = item.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    all.push(item)
  }
  return all.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, cap)
}
