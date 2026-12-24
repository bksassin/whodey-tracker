// Downloads the 32 team logos (the versions for dark backgrounds) and saves them in public/logos (small, in the app)
// and public/logos/large (for the score moment and the share picture, loaded only when used).
//   node scripts/fetch-team-logos.mjs
// Run it again if a team changes its logo. The logos belong to the teams and the NFL; see src/lib/teamLogo.ts.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const TEAMS = 'ari atl bal buf car chi cin cle dal den det gb hou ind jax kc lac lar lv mia min ne no nyg nyj phi pit sea sf tb ten wsh'.split(' ')
const out = fileURLToPath(new URL('../public/logos/', import.meta.url))
mkdirSync(`${out}large`, { recursive: true })
await Promise.all(
  TEAMS.map(async (t) => {
    const res = await fetch(`https://a.espncdn.com/i/teamlogos/nfl/500-dark/${t}.png`)
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`${t}: ${res.status}`)
    // 168 px: sharp at the biggest size shown (56 px) on a 3x phone screen.
    const src = Buffer.from(await res.arrayBuffer())
    const save = (px, file) => sharp(src).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(file)
    await Promise.all([save(168, `${out}${t}.webp`), save(440, `${out}large/${t}.webp`)])
  }),
)
console.log(`${TEAMS.length} logos saved`)
