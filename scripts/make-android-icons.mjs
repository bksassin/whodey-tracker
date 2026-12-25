// Makes the Android app's icons from the same 3D football as the website (scripts/team-icons), leather on grass:
//   node scripts/make-android-icons.mjs
// - adaptive launcher icon (Android 8+): ball layer over a grass layer, plus a one-color layer for themed icons
// - plain launcher icons for Android 7, the launch-screen ball, and the status-bar ball for alerts
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { render, paint } from './team-icons/ball3d.mjs'
import { NEUTRAL } from './team-icons/colors.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const res = `${root}android/app/src/main/res/`
const dir = (d) => (mkdirSync(res + d, { recursive: true }), `${res}${d}/`)
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

// The full-bleed picture: in a 108 dp layer Android shows the middle 72 dp, so the ball is drawn at 54 dp across.
const LAYER = 432
const shot = async (fit) => sharp(paint(render(LAYER, 3, fit), NEUTRAL), { raw: { width: LAYER, height: LAYER, channels: 4 } }).png().toBuffer()
const layer = await shot(0.62)
// Launch screen: the rounded icon, like the website's opening.
const rounded = async (size, pad) => {
  const inner = Math.round(size * (1 - 2 * pad))
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${inner}" height="${inner}"><rect width="${inner}" height="${inner}" rx="${inner * 0.22}"/></svg>`)
  const tile = await sharp(`${root}public/icons/icon-maskable-512.png`).resize(inner, inner).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
  const m = Math.round((size - inner) / 2)
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: tile, left: m, top: m }]).png()
}
const badge = `${root}public/icons/badge-96.png`

for (const [d, k] of Object.entries(DENSITIES)) {
  const mip = dir(`mipmap-${d}`)
  const draw = dir(`drawable-${d}`)
  const L = 108 * k
  await sharp(layer).resize(L, L).removeAlpha().png().toFile(`${mip}ic_launcher_layer.png`)
  const mono = Math.round(56 * k)
  const m = Math.round((L - mono) / 2)
  await sharp({ create: { width: L, height: L, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: await sharp(badge).resize(mono, mono).toBuffer(), left: m, top: m }])
    .png()
    .toFile(`${draw}ic_launcher_monochrome.png`)
  await (await rounded(48 * k, 2 / 48)).toFile(`${mip}ic_launcher.png`)
  const s = 48 * k
  const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${s * 0.46}"/></svg>`)
  await sharp(`${root}public/icons/icon-maskable-512.png`).resize(s, s).ensureAlpha().composite([{ input: circle, blend: 'dest-in' }]).png().toFile(`${mip}ic_launcher_round.png`)
  await sharp(badge).resize(24 * k, 24 * k).png().toFile(`${draw}ic_stat_alert.png`)
  // Launch screen: Android 12+ shows the middle two thirds of a 288 dp picture.
  await (await rounded(288 * k, 0.32)).toFile(`${draw}splash_ball.png`)
}
writeFileSync(`${dir('drawable')}empty.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<!-- The launcher picture is one full-bleed layer (the background); the foreground has nothing to add. -->\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n    <solid android:color="@android:color/transparent" />\n</shape>\n`)
const adaptive = `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by scripts/make-android-icons.mjs -->\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_layer"/>\n    <foreground android:drawable="@drawable/empty"/>\n    <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>\n</adaptive-icon>\n`
for (const n of ['ic_launcher', 'ic_launcher_round']) writeFileSync(`${dir('mipmap-anydpi-v26')}${n}.xml`, adaptive)
console.log(`Android icons written under ${res}`)
