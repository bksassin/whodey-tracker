// Generates public/icons/badge-96.png: the notification badge Android shows in the status bar.
// Android uses only the alpha channel, so it is the app icon's slanted band (same geometry as
// public/icons/favicon.svg, drawn a little bolder) in white on transparent, with no tile.
// Pure JS + node:zlib PNG encoder, 4x4 supersampled; no dependencies.
// Usage: node scripts/make-badge-icon.mjs
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons', 'badge-96.png')
const SIZE = 96
// 64-unit design space; the app icon's band is [[38,8],[50,8],[26,56],[14,56]].
const BAND = [[37, 4], [53, 4], [27, 60], [11, 60]]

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
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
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

const SS = 4
const buf = Buffer.alloc(SIZE * SIZE * 4)
for (let py = 0; py < SIZE; py++) {
  for (let px = 0; px < SIZE; px++) {
    let hits = 0
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const x = ((px + (sx + 0.5) / SS) * 64) / SIZE
        const y = ((py + (sy + 0.5) / SS) * 64) / SIZE
        if (inPoly(BAND, x, y)) hits++
      }
    }
    const i = (py * SIZE + px) * 4
    buf[i] = buf[i + 1] = buf[i + 2] = 255
    buf[i + 3] = Math.round((hits / (SS * SS)) * 255)
  }
}
writeFileSync(out, png(SIZE, SIZE, buf))
console.log(`wrote ${out}`)
