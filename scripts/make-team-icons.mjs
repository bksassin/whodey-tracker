// Makes every app icon: the 3D football in each team's colors, plus the neutral one (no team picked).
//   node scripts/make-team-icons.mjs          (--reel: only the opening animation's strip, from the icons already made)
// Neutral goes to public/icons/, teams to public/icons/teams/<abbr>-*.  Uses `sharp` (already in
// node_modules through wrangler) for resizing and PNG/WebP output. Takes about a minute.
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { render, paint } from './team-icons/ball3d.mjs'
import { round, SHAPE } from './team-icons/flat.mjs'
import { NEUTRAL, TEAM_ICON_COLORS } from './team-icons/colors.mjs'

const out = fileURLToPath(new URL('../public/icons/', import.meta.url))
mkdirSync(`${out}teams`, { recursive: true })

/** Every ball side by side, alphabetical by abbreviation, then the neutral one (src/lib/opening.ts REEL). */
async function reel() {
  const CELL = 135
  const BALL = 120
  const files = [...Object.keys(TEAM_ICON_COLORS).sort().map((a) => `teams/${a.toLowerCase()}-512.png`), 'icon-512.png']
  const balls = await Promise.all(files.map((f) => sharp(out + f).resize(BALL, BALL).png().toBuffer()))
  await sharp({ create: { width: CELL * files.length, height: CELL, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(balls.map((input, i) => ({ input, left: i * CELL + 7, top: 7 })))
    .webp({ quality: 80 })
    .toFile(`${out}teams/reel.webp`)
}
if (process.argv.includes('--reel')) {
  await reel()
  process.exit(0)
}

const SIZE = 512
const full = render(SIZE, 3)
// Android may crop a maskable icon to a circle 80% as wide as the picture: keep the ball inside it.
const safe = render(SIZE, 3, 0.8)

const corners = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect width="${s}" height="${s}" rx="${s * 0.22}"/></svg>`)
const picture = (shading, colors) => sharp(paint(shading, colors), { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer()
const PNG = { palette: true, quality: 92, effort: 8, dither: 0.8 }
async function icon(src, size, file, { rounded = true } = {}) {
  let img = await sharp(src).resize(size, size).png().toBuffer()
  if (rounded) img = await sharp(img).composite([{ input: corners(size), blend: 'dest-in' }]).png().toBuffer()
  const o = rounded ? sharp(img) : sharp(img).removeAlpha()
  await (file.endsWith('.webp') ? o.webp({ quality: 88 }) : o.png(PNG)).toFile(out + file)
}
const favicon = (c) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${c[0]}"/><g transform="translate(32 32) scale(.94) translate(-32 -32)">${round(c)}</g></svg>\n`

async function set(colors, name) {
  const [a, m] = await Promise.all([picture(full, colors), picture(safe, colors)])
  await Promise.all([
    icon(a, 96, name('96.webp')),
    icon(a, 192, name('192.png')),
    icon(a, 512, name('512.png')),
    icon(m, 512, name('maskable-512.png'), { rounded: false }),
    icon(a, 180, name('touch.png'), { rounded: false }),
  ])
  writeFileSync(out + name('favicon.svg'), favicon(colors))
}

const NEUTRAL_FILES = { '96.webp': 'icon-96.webp', '192.png': 'icon-192.png', '512.png': 'icon-512.png', 'maskable-512.png': 'icon-maskable-512.png', 'touch.png': 'apple-touch-icon.png', 'favicon.svg': 'favicon.svg' }
await set(NEUTRAL, (f) => NEUTRAL_FILES[f])
for (const [abbr, colors] of Object.entries(TEAM_ICON_COLORS)) await set(colors, (f) => `teams/${abbr.toLowerCase()}-${f}`)

await reel()

// Android's status bar uses only the alpha channel: a white ball with the stripes and laces cut out.
const cut = (d, w) => `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round"/>`
await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64"><mask id="m"><path d="${SHAPE}" fill="#fff"/>${cut('M20,4 Q6,32 20,60 M44,4 Q58,32 44,60', 4)}${cut('M23,32 H41 M27,27.5 V36.5 M32,27.5 V36.5 M37,27.5 V36.5', 3.2)}</mask><g transform="rotate(-32 32 32) translate(32 32) scale(1.08) translate(-32 -32)"><rect width="64" height="64" fill="#fff" mask="url(#m)"/></g></svg>`,
  ),
)
  .png()
  .toFile(`${out}badge-96.png`)
console.log(`icons for ${Object.keys(TEAM_ICON_COLORS).length} teams and the neutral one written to public/icons`)
