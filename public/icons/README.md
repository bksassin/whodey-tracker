# App icons

Original artwork, no team or league marks: a 3D football rendered in code, recolored per team.
Everything here is made by one script (about a minute):

```sh
node scripts/make-team-icons.mjs
```

Colors are in `scripts/team-icons/colors.mjs`. The ball itself is `ball3d.mjs`; `flat.mjs` is the flat version for tiny spots.

| Neutral (no team picked) | Per team, in `teams/` | Use |
| --- | --- | --- |
| `icon-96.webp` | `<abbr>-96.webp` | The app's own screens |
| `icon-192.png`, `icon-512.png` | `<abbr>-192.png`, `<abbr>-512.png` | Install manifest; 192 is also the picture on alerts |
| `icon-maskable-512.png` | `<abbr>-maskable-512.png` | Manifest, maskable: full-bleed, ball inside the 80% safe zone |
| `apple-touch-icon.png` | `<abbr>-touch.png` | iPhone home screen (iOS rounds the corners) |
| `favicon.svg` | `<abbr>-favicon.svg` | Browser tab |
| | `reel.webp` | Opening animation: all 32 balls and the neutral one in a strip |
| `badge-96.png` | | Status bar on Android (one color) |

`src/lib/teamIcon.ts` picks the files; `vite.config.ts` writes one install manifest per team.
