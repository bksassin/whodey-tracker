// The final score as a picture for an Instagram story (1080 x 1920), drawn on the phone; nothing is uploaded.
// Text stays clear of the top and bottom, where Instagram draws its own buttons.
import { APP_NAME, SITE_URL } from './config'
import type { PanelGame } from './liveScore'
import { matchupFills, teamAccent, type TeamFill } from './teamColors'
import { iconPaths } from './teamIcon'
import { loadLargeLogo } from './teamLogo'
import { teamByAbbr } from './teams'

export const SHARE_W = 1080
export const SHARE_H = 1920
const BG = '#0B0B0C'
const INK = '#F5F5F4'
const QUIET = '#A8A8AD'
const DISPLAY = '"Big Shoulders Display Variable", Impact, sans-serif'
const SANS = '"Inter Variable", system-ui, sans-serif'

/** The line above the score: a win for the fan's team says so; everything else is just the final. */
export function shareHeadline(g: Pick<PanelGame, 'home' | 'away' | 'homeScore' | 'awayScore'>, myAbbr: string): string {
  const mine = g.home.abbr === myAbbr ? [g.home, g.homeScore, g.awayScore] as const : g.away.abbr === myAbbr ? [g.away, g.awayScore, g.homeScore] as const : null
  return mine && mine[1] > mine[2] ? `${mine[0].name} win!` : 'Final score'
}

/** Quarter by quarter, or null when the feed doesn't add up to the final score (then the table is left out). */
export function shareQuarters(g: Pick<PanelGame, 'homeLinescores' | 'awayLinescores' | 'homeScore' | 'awayScore'>): { labels: string[]; away: number[]; home: number[] } | null {
  const { homeLinescores: home, awayLinescores: away } = g
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
  if (home.length < 4 || home.length !== away.length || home.length > 6 || sum(home) !== g.homeScore || sum(away) !== g.awayScore) return null
  return { labels: home.map((_, i) => (i < 4 ? `Q${i + 1}` : i === 4 ? 'OT' : `OT${i - 3}`)), away, home }
}

const picture = async (src: string) => {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export async function drawFinal(g: PanelGame, opts: { label: string | null; myAbbr: string }): Promise<Blob> {
  const { away, home } = g
  const [awayLogo, homeLogo, ball] = await Promise.all([
    loadLargeLogo(away.abbr),
    loadLargeLogo(home.abbr),
    picture(iconPaths(teamByAbbr(opts.myAbbr)?.id ?? null).large).catch(() => null),
    document.fonts.load(`900 100px ${DISPLAY}`).catch(() => null),
    document.fonts.load(`600 40px ${SANS}`).catch(() => null),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = SHARE_W
  canvas.height = SHARE_H
  const c = canvas.getContext('2d')
  if (!c) throw new Error('no canvas')
  const mid = SHARE_W / 2
  const accent = teamAccent(opts.myAbbr).base
  const fills = matchupFills(away.abbr, home.abbr, opts.myAbbr)

  /** Centered on x unless told otherwise; shrinks to fit `max`. */
  const text = (s: string, x: number, y: number, size: number, color: string, o: { font?: string; weight?: number; align?: CanvasTextAlign; max?: number; spacing?: number } = {}) => {
    const set = (px: number) => (c.font = `${o.weight ?? 900} ${px}px ${o.font ?? DISPLAY}`)
    c.letterSpacing = `${o.spacing ?? 0}px`
    c.textAlign = o.align ?? 'center'
    c.fillStyle = color
    set(size)
    const w = c.measureText(s).width
    if (o.max && w > o.max) set(Math.floor((size * o.max) / w))
    c.fillText(s, x, y)
  }

  c.fillStyle = BG
  c.fillRect(0, 0, SHARE_W, SHARE_H)
  const glow = c.createRadialGradient(mid, 500, 0, mid, 500, 900)
  glow.addColorStop(0, `${accent}38`)
  glow.addColorStop(1, `${accent}00`)
  c.fillStyle = glow
  c.fillRect(0, 0, SHARE_W, SHARE_H)

  // App name, with the ball.
  const [first, ...rest] = APP_NAME.toUpperCase().split(' ')
  c.font = `900 72px ${DISPLAY}`
  c.letterSpacing = '0px'
  const w1 = c.measureText(`${first} `).width
  const w2 = c.measureText(rest.join(' ')).width
  const left = mid - (w1 + w2 + (ball ? 100 : 0)) / 2
  if (ball) c.drawImage(ball, left, 228, 80, 80)
  const nameAt = left + (ball ? 100 : 0)
  text(`${first} `, nameAt, 294, 72, INK, { align: 'left' })
  text(rest.join(' '), nameAt + w1, 294, 72, accent, { align: 'left' })

  text([opts.label, g.overtime ? 'Final/OT' : 'Final'].filter(Boolean).join(' · ').toUpperCase(), mid, 388, 38, QUIET, { font: SANS, weight: 700, spacing: 6 })
  text(shareHeadline(g, opts.myAbbr).toUpperCase(), mid, 545, 150, INK, { max: 980 })

  // Both teams' colors, split like the app's score panel.
  const top = 610
  const bottom = 1310
  const slant = 65
  c.fillStyle = fills.away.bg
  c.fillRect(0, top, SHARE_W, bottom - top)
  const half = (shift: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(mid + slant + shift, top)
    c.lineTo(SHARE_W, top)
    c.lineTo(SHARE_W, bottom)
    c.lineTo(mid - slant + shift, bottom)
    c.fill()
  }
  half(-9, '#000000')
  half(0, fills.home.bg)
  const side = (x: number, team: typeof home, logo: HTMLImageElement | null, score: number, fill: TeamFill, lost: boolean) => {
    if (logo) {
      c.fillStyle = BG
      c.beginPath()
      c.arc(x, top + 185, 140, 0, Math.PI * 2)
      c.fill()
      c.drawImage(logo, x - 100, top + 85, 200, 200)
    }
    text(team.abbr, x, top + 415, 90, fill.fg)
    c.globalAlpha = lost ? 0.62 : 1
    text(String(score), x, top + 645, 270, fill.fg, { max: 400 })
    c.globalAlpha = 1
  }
  side(262, away, awayLogo, g.awayScore, fills.away, g.awayScore < g.homeScore)
  side(SHARE_W - 262, home, homeLogo, g.homeScore, fills.home, g.homeScore < g.awayScore)

  const q = shareQuarters(g)
  if (q) {
    const n = q.labels.length + 1
    const x = (i: number) => 340 + ((i + 0.5) * 640) / n
    ;[...q.labels, 'T'].forEach((l, i) => text(l, x(i), 1385, 32, QUIET, { font: SANS, weight: 600 }))
    ;[
      { t: away, s: q.away, total: g.awayScore, y: 1450 },
      { t: home, s: q.home, total: g.homeScore, y: 1520 },
    ].forEach(({ t, s, total, y }) => {
      text(t.abbr, 110, y, 52, INK, { align: 'left' })
      s.forEach((v, i) => text(String(v), x(i), y, 50, QUIET, { weight: 700 }))
      text(String(total), x(n - 1), y, 54, INK)
    })
  }

  text(new URL(SITE_URL).host, mid, 1610, 40, accent, { font: SANS, weight: 700 })
  text('Independent fan app', mid, 1655, 26, QUIET, { font: SANS, weight: 500 })

  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'))
}
