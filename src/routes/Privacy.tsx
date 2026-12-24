import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/Card'
import { ExternalLink } from '@/components/ui/ExternalLink'
import { PageHeader } from '@/components/layout/PageHeader'
import { pageTitle, useDocumentTitle } from '@/hooks/useDocumentTitle'
import { APP_NAME, DEVELOPER, PRIVACY_EFFECTIVE, SITE_URL } from '@/lib/config'

// Written from the code: src/store/settings.ts and src/main.tsx (on-device storage), src/lib/geo.ts
// (ZIP lookup, one-shot location), worker/push/store.ts and native.ts (Firestore `pushSubs` and
// `fcmTokens`), worker/push/routes.ts (in-memory rate limit), worker/upstream (server-side data).
// Keep it in step when any of those change. Also the Google Play privacy policy URL.

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" className="space-y-2 text-sm leading-relaxed text-ink-1">
      <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">{title}</h2>
      {children}
    </Card>
  )
}

const List = ({ children }: { children: ReactNode }) => <ul className="list-disc space-y-1.5 pl-5 marker:text-stripe">{children}</ul>
const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-ink-0">{children}</strong>

export default function Privacy() {
  useDocumentTitle(pageTitle('Privacy policy'))
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={`Effective ${PRIVACY_EFFECTIVE}`}
        title="Privacy policy"
        description={`How ${APP_NAME} handles your data, on the website (${SITE_URL.replace('https://', '')}) and in the Android app.`}
      />
      <div className="space-y-4">
        <Block title="The short version">
          <List>
            <li>No accounts, no ads, no analytics and no tracking cookies.</li>
            <li>Your settings stay on your device.</li>
            <li>
              The only thing kept on our server is what it takes to send game alerts, and only if you turn them on. It doesn't
              include your name, email, phone number or location.
            </li>
            <li>We never sell or share your data.</li>
          </List>
        </Block>

        <Block title="Who we are">
          <p>
            {APP_NAME} is a free, unofficial football fan app made by {DEVELOPER.name}. It is not affiliated with the NFL or any
            NFL team. This policy covers the website and the Android app.
          </p>
        </Block>

        <Block title="What stays on your device">
          <p>
            Your settings (time zone, TV market or ZIP code, region, units, alert choices and display options) and a copy of
            recently loaded game data, so the app opens fast and works offline. They are kept in your browser's storage
            (localStorage and IndexedDB), or in the Android app's own storage. They are not sent to us.
          </p>
        </Block>

        <Block title="Game alerts (only if you turn them on)">
          <p>To send you alerts, our server keeps one record for your device:</p>
          <List>
            <li>
              <B>On the website:</B> the push address your browser gives us (a web address at your browser's push service)
              and its two encryption keys.
            </li>
            <li>
              <B>In the Android app:</B> the Firebase Cloud Messaging token for the app on your phone.
            </li>
            <li>
              <B>Both:</B> the team you follow, which alerts you picked (kickoff reminder, scores, final) and three dates: when the record was
              created, last updated and last sent a test alert.
            </li>
          </List>
          <p>
            That's all: no name, email, phone number, location, IP address or device details. The record is stored in Google
            Cloud Firestore (Firebase) and is used only to send your alerts. Alerts are delivered by your device's push service:
            Google (Chrome, Android and the Android app, through Firebase Cloud Messaging), Mozilla (Firefox), Apple (Safari)
            or Microsoft (Edge on Windows).
          </p>
          <p>
            The record is deleted as soon as you turn alerts off, or automatically when the push service tells us your device
            can no longer get them (for example, after you uninstall the app or block its notifications).
          </p>
        </Block>

        <Block title="Your location and ZIP code">
          <p>Setting your TV market is optional and only used to show which local channel carries the game.</p>
          <List>
            <li>
              If you type a ZIP code, your device sends just that ZIP to Zippopotam.us to look up its rough location. The
              result is saved only on your device.
            </li>
            <li>
              If you tap <B>Use my location</B>, your device asks for permission first. Your position is used once, on your
              device, to pick the nearest TV market. It is never sent to us or saved.
            </li>
          </List>
        </Block>

        <Block title="Other services">
          <p>
            <B>Our server</B> runs on Google Firebase (Hosting and Cloud Functions). It fetches scores, schedules, standings,
            news and past results from ESPN, nflverse and, for some teams, the club's own website, and kickoff weather from Open-Meteo. Those requests come from our
            server, not your device, and carry nothing about you.
          </p>
          <p>Your device connects directly to:</p>
          <List>
            <li>Our server on Firebase, to load the website and the app's game data.</li>
            <li>
              ESPN, to load team logos, and ESPN and the NFL clubs' image server, to load news photos. Turn on <B>Reduced data mode</B> in
              Settings to stop both, or turn off <B>Show article images</B> to stop just the photos.
            </li>
            <li>Zippopotam.us, only when you look up a ZIP code.</li>
            <li>Your push service, only if alerts are on.</li>
            <li>
              Stripe, only if you tap a tip link on the website. Stripe handles the payment on its own page under its own
              privacy policy; we never see your card details.
            </li>
          </List>
          <p>
            Like any website host, Google may keep standard technical logs (such as IP address, browser type and time of a
            request) for a short time for security and reliability. We don't use them to identify or track you. To stop abuse,
            our server also counts recent alert sign-up requests per IP address in memory for 10 minutes; that count is never
            saved.
          </p>
        </Block>

        <Block title="What we don't do">
          <List>
            <li>No accounts or sign-in.</li>
            <li>No analytics, advertising IDs or tracking of any kind.</li>
            <li>No ads. The app sets no cookies.</li>
            <li>No selling, renting or sharing of data.</li>
          </List>
        </Block>

        <Block title="Deleting your data">
          <List>
            <li>
              <B>Turn off alerts</B> in{' '}
              <Link to="/settings" hash="alerts" className="text-ink-0 underline decoration-line underline-offset-4 hover:decoration-stripe">
                Settings
              </Link>
              : your alert record is removed from our server right away. Do this first if you want alerts to stop.
            </li>
            <li>
              <B>Clear saved data</B> in Settings removes your settings and cached data from the device.
            </li>
            <li>
              <B>Uninstall the Android app</B>, or clear this site's data in your browser, to remove everything on the device.
              Any alert record left on our server is deleted the next time an alert can't be delivered.
            </li>
          </List>
        </Block>

        <Block title="Children">
          <p>
            {APP_NAME} is not directed at children under 13, and we don't knowingly collect personal information from
            children.
          </p>
        </Block>

        <Block title="Changes and contact">
          <p>
            If this policy changes, we'll update this page and the effective date above. Questions? Contact {DEVELOPER.name}{' '}
            through <ExternalLink href={DEVELOPER.url}>{DEVELOPER.url.replace(/^https:\/\/|\/$/g, '')}</ExternalLink>.
          </p>
        </Block>
      </div>
    </div>
  )
}
