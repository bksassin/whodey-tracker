// Generates the Android app's legacy launcher PNGs (android/app/src/main/res/mipmap-*/ic_launcher.png
// and ic_launcher_round.png), used only on Android 7.x; Android 8+ uses the adaptive icon, which is
// vector (drawable/ic_launcher_foreground.xml on @color/ic_launcher_background). Same artwork as
// public/icons (dark tile, one slanted hot-orange band). Pure JS + node:zlib, 4x4 supersampled.
// Usage: node scripts/make-android-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const res = join(dirname(fileURLToPath(import.meta.url)), '..', 'android', 'app', 'src', 'main', 'res')
const BG = [0x0b, 0x0b, 0x0c]
const OR = [0xfb, 0x4f, 0x14]
const BAND = [[38, 8], [50, 8], [26, 56], [14, 56]] // 64-unit design space (public/icons/favicon.svg)
const DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }

const crcT = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (b) => {
  let c = 0xffffffff
  for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
function inPoly(p, px, py) {
  let inside = false
  for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
    const [xa, ya] = p[a]
    const [xb, yb] = p[b]
    if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) inside = !inside
  }
  return inside
}
// Shapes in the 64-unit space. Legacy icons keep a small margin like Android's own (2/48 each side).
const M = (64 * 2) / 48
function inRoundRect(x, y) {
  const r = 12
  const lo = M + r
  const hi = 64 - M - r
  const cx = Math.min(Math.max(x, lo), hi)
  const cy = Math.min(Math.max(y, lo), hi)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}
const inCircle = (x, y) => (x - 32) ** 2 + (y - 32) ** 2 <= (32 - M) ** 2

function render(size, round) {
  const buf = Buffer.alloc(size * size * 4)
  const SS = 4
  const scale = round ? 0.8 : 0.9 // keep the band's tips inside the shape
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const X = ((px + (sx + 0.5) / SS) * 64) / size
          const Y = ((py + (sy + 0.5) / SS) * 64) / size
          if (!(round ? inCircle(X, Y) : inRoundRect(X, Y))) continue
          const c = inPoly(BAND, 32 + (X - 32) / scale, 32 + (Y - 32) / scale) ? OR : BG
          r += c[0]
          g += c[1]
          b += c[2]
          a += 1
        }
      }
      const i = (py * size + px) * 4
      if (a) {
        buf[i] = Math.round(r / a)
        buf[i + 1] = Math.round(g / a)
        buf[i + 2] = Math.round(b / a)
      }
      buf[i + 3] = Math.round((a / (SS * SS)) * 255)
    }
  }
  return png(size, size, buf)
}

for (const [d, size] of Object.entries(DENSITIES)) {
  const dir = join(res, `mipmap-${d}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'ic_launcher.png'), render(size, false))
  writeFileSync(join(dir, 'ic_launcher_round.png'), render(size, true))
}
console.log(`wrote legacy launcher icons under ${res}`)
