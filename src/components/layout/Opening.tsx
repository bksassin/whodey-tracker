import { useEffect, useState, type CSSProperties } from 'react'
import { APP_NAME } from '@/lib/config'
import { REEL_COUNT, REEL_SRC, reelStops, useOpening, type OpeningKind } from '@/lib/opening'
import { iconPaths } from '@/lib/teamIcon'
import { teamById } from '@/lib/teams'

/** How long each one stays before it fades out (app.css has the steps inside). */
const PLAY_MS: Record<OpeningKind, number> = { full: 3300, short: 1050 }
const LEAVE_MS = 260
/** On a slow connection, don't hold the app for the pictures. */
const PICTURES_MS = 1500

const WORDS = ['Games', 'Standings', 'Schedule', 'News']

const loaded = (src: string) => {
  const img = new Image()
  img.src = src
  return img.decode()
}

/**
 * The opening animation, over the app while it loads underneath. A tap or any key skips it. Decorative:
 * screen readers get the app right away.
 */
export function Opening() {
  const { kind, teamId, done, finish } = useOpening()
  if (!kind || done) return null
  return <Play kind={kind} teamId={teamId} onDone={finish} />
}

function Play({ kind, teamId, onDone }: { kind: OpeningKind; teamId: string | null; onDone: () => void }) {
  const ball = iconPaths(teamId).large
  /** null until the pictures are in; falls back to the short one if the reel is too slow. */
  const [show, setShow] = useState<OpeningKind | null>(null)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    let live = true
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('late')), PICTURES_MS))
    Promise.race([Promise.all([loaded(ball), kind === 'full' ? loaded(REEL_SRC) : null]), late]).then(
      () => live && setShow(kind),
      () => live && setShow('short'),
    )
    return () => {
      live = false
    }
  }, [ball, kind])

  useEffect(() => {
    if (!show) return
    const t = setTimeout(() => setLeaving(true), PLAY_MS[show])
    return () => clearTimeout(t)
  }, [show])

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(onDone, LEAVE_MS)
    return () => clearTimeout(t)
  }, [leaving, onDone])

  useEffect(() => {
    const skip = () => setLeaving(true)
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [])

  const { from, to } = reelStops(teamId)
  const [first, ...rest] = APP_NAME.split(' ')
  const name = teamId ? teamById(teamId)?.displayName : null

  return (
    <div
      aria-hidden="true"
      onClick={() => setLeaving(true)}
      data-kind={show ?? undefined}
      data-leaving={leaving || undefined}
      className="opening fixed inset-0 z-[100] flex touch-none flex-col items-center justify-center overflow-hidden bg-bg-0 select-none"
      style={{ '--reel-from': from, '--reel-to': to, '--reel-count': REEL_COUNT } as CSSProperties}
    >
      {show ? (
        <>
          <div className="opening-stage relative h-36 w-full max-w-2xl">
            {show === 'full' ? <div className="opening-reel" style={{ backgroundImage: `url(${REEL_SRC})` }} /> : null}
            <img src={ball} alt="" width={136} height={136} draggable={false} className="opening-ball absolute top-1/2 left-1/2 size-[136px]" />
          </div>
          <div className="relative mt-5 px-2">
            <p className="opening-name font-display text-[56px] leading-none font-black whitespace-nowrap text-ink-0 uppercase tracking-tight">
              {first} <span className="text-stripe">{rest.join(' ')}</span>
            </p>
            <span className="opening-line absolute inset-0">
              <span className="absolute -top-2 -bottom-2 left-0 w-1.5 -skew-x-12 rounded-full bg-stripe" />
            </span>
          </div>
          <div className="mt-4 h-14 text-center text-base font-semibold text-ink-1">
            <p className="opening-word">{show === 'full' ? "Track your team's" : name}</p>
            {show === 'full' ? (
              <p className="mt-1 flex gap-x-3 text-ink-0">
                {WORDS.map((w, i) => (
                  <span key={w} className="opening-word" style={{ '--i': i + 1 } as CSSProperties}>
                    {w}
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}
