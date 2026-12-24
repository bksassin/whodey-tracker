// Downloads the 32 team logos (the versions for dark backgrounds) and saves them, small, in public/logos.
//   node scripts/fetch-team-logos.mjs
// Run it again if a team changes its logo. The logos belong to the teams and the NFL; see src/lib/teamLogo.ts.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const TEAMS = 'ari atl bal buf car chi cin cle dal den det gb hou ind jax kc lac lar lv mia min ne no nyg nyj phi pit sea sf tb ten wsh'.split(' ')
const out = fileURLToPath(new URL('../public/logos/', import.meta.url))
mkdirSync(out, { recursive: true })
await Promise.all(
  TEAMS.map(async (t) => {
    const res = await fetch(`https://a.espncdn.com/i/teamlogos/nfl/500-dark/${t}.png`)
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`${t}: ${res.status}`)
    // 168 px: sharp at the biggest size shown (56 px) on a 3x phone screen.
    const img = sharp(Buffer.from(await res.arrayBuffer())).resize(168, 168, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    await img.webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(`${out}${t}.webp`)
  }),
)
console.log(`${TEAMS.length} logos saved`)
