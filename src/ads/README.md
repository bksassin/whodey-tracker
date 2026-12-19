# `src/ads`: ad slot scaffold

A small, dormant, copy-paste module that reserves sponsor/ad placements. By default the provider is
`'house'`: each slot shows a static house card, either a link card or (as in Who Dey Tracker) a share-the-app card using the Web Share API with a copy-link fallback. **No third-party script loads and no ads are
served** unless you switch to a real network and fill in its ids.

Who Dey Tracker intentionally stays on `'house'`. It is a free, ad-free, non-commercial fan app.

## Files

| File | What it does |
| --- | --- |
| `config.ts` | Provider, placements and sizes, house card text, AdSense ids, `?ads=` and `VITE_ADS_PROVIDER` overrides. |
| `visibility.ts` | `shouldRender(state)`: pure visibility rule (unit tested). |
| `AdSlot.tsx` | `<AdSlot placement="..." />`: reserves height, renders house card or an AdSense `<ins>`. |
| `consent.ts` | Consent store (`cg.ads-consent.v1`). Only used for real networks. |
| `ConsentBanner.tsx` | Bottom sheet asking for consent. Only shown for real networks with unknown consent. |
| `loader.ts` | Injects the network script lazily, once, only with consent and a client id. |
| `host.ts` | The only file that reads app state (reduced data, "Show the share-the-app card"). |

## Copying into another app

Needs: React, `zustand` (with `persist`), a `Card` component, an external-link component, a `Button`,
a `cn` helper, and TanStack Router `Link` (or swap for your router's link) in `AdSlot.tsx`.

1. Copy the folder to `src/ads`.
2. Edit `host.ts` to return that app's reduced-data and show-slot preferences (or constants).
3. Edit `config.ts`: placements, sizes, house card text and link.
4. Place the slots: `<AdSlot placement="rail-bottom" />` (left rail, desktop), `<AdSlot placement="rail-right" />`
   (right rail, wide desktop), `<AdSlot placement="mobile-bottom" className="lg:hidden" />` (end of page content,
   above the footer and tab bar). Mount `<ConsentBanner />` once in the shell.
5. Run `src/ads/config.test.ts`.

## Overrides

- `VITE_ADS_PROVIDER=none|house|adsense` at build time beats the config default.
- `?ads=off` hides every slot for the rest of the browser tab session (screenshots); `?ads=on` clears it.
- `?sim=` test fixtures never load a network script.

## Turning on AdSense (makes the app commercial)

Enabling real ads turns an app into a commercial product. Check the data sources' terms, your own
legal posture, and the store/hosting rules before doing it.

1. Get the site approved in AdSense for its production domain and add `ads.txt` at the site root.
2. Set `adsense.client` (`ca-pub-...`) and one `adsense.slots[placement]` id per placement.
3. Set `provider: 'adsense'` (or `VITE_ADS_PROVIDER=adsense`) and change placement `label`s to `Advertisement`.
4. Publish a privacy policy that covers ad cookies, and keep `requireConsent: true`. For EEA/UK/CH visitors
   use a Google-certified CMP instead of (or alongside) the built-in banner.
5. Allow `pagead2.googlesyndication.com` and related hosts in any Content Security Policy.
