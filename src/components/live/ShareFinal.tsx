import { useEffect, useState } from 'react'
import { Download, Share2 } from 'lucide-react'
import { buttonStyles } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useMyTeam } from '@/hooks/useMyTeam'
import { finalShareText } from '@/hooks/useDocumentTitle'
import { SITE_URL } from '@/lib/config'
import type { PanelGame } from '@/lib/liveScore'
import { isNative } from '@/lib/native'
import { drawFinal, SHARE_H, SHARE_W } from '@/lib/shareImage'
import { ShareButton } from './ShareButton'

const canShareFiles = (file: File) => {
  if (isNative()) return true
  try {
    return typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [file] })
  } catch {
    return false
  }
}

/** "Share" on a final score: a picture sized for an Instagram story, or the link. */
export function ShareFinal({ game, label, gameId }: { game: PanelGame; label: string | null; gameId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={buttonStyles('secondary', 'sm')}>
        <Share2 aria-hidden="true" className="size-4" /> Share
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Share the final">
        {open ? <Picture game={game} label={label} gameId={gameId} /> : null}
      </Sheet>
    </>
  )
}

function Picture({ game, label, gameId }: { game: PanelGame; label: string | null; gameId: string }) {
  const myAbbr = useMyTeam().team.abbr
  const [made, setMade] = useState<{ file: File; url: string } | 'failed' | null>(null)
  const text = finalShareText(game, myAbbr)

  useEffect(() => {
    let live = true
    let url: string | null = null
    drawFinal(game, { label, myAbbr }).then(
      (blob) => {
        if (!live) return
        url = URL.createObjectURL(blob)
        setMade({ file: new File([blob], `${game.away.abbr}-${game.home.abbr}-final.png`.toLowerCase(), { type: 'image/png' }), url })
      },
      () => live && setMade('failed'),
    )
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
    // Drawn once, when the sheet opens: a final doesn't change while you look at it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ready = made && made !== 'failed' ? made : null
  const share = async () => {
    if (!ready) return
    try {
      if (isNative()) await (await import('@/lib/nativeShare')).shareFile(ready.file, text)
      else await navigator.share({ files: [ready.file], title: text })
    } catch {
      /* closed without sharing */
    }
  }
  return (
    <div className="flex flex-col items-center gap-4">
      {made === 'failed' ? (
        <p className="py-6 text-sm text-ink-1">Couldn't make the picture. You can still share the link.</p>
      ) : ready ? (
        <img src={ready.url} alt={`Picture of the final score: ${text}`} width={SHARE_W} height={SHARE_H} className="h-[46dvh] w-auto rounded-xl ring-1 ring-line" />
      ) : (
        <div role="status" className="skeleton-shimmer aspect-[9/16] h-[46dvh] rounded-xl">
          <span className="sr-only">Making the picture</span>
        </div>
      )}
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        {ready && canShareFiles(ready.file) ? (
          <button type="button" onClick={() => void share()} className={buttonStyles('primary')}>
            <Share2 aria-hidden="true" className="size-4" /> Share picture
          </button>
        ) : null}
        {/* The Android app can't save a download; its share sheet covers it. */}
        {ready && !isNative() ? (
          <a href={ready.url} download={ready.file.name} className={buttonStyles(canShareFiles(ready.file) ? 'secondary' : 'primary')}>
            <Download aria-hidden="true" className="size-4" /> Save picture
          </a>
        ) : null}
      </div>
      <p className="flex items-center gap-1 text-sm text-ink-1">
        Or share the link
        <ShareButton label="Share the link" title={text} text={text} url={`${SITE_URL}/game/${gameId}`} />
      </p>
    </div>
  )
}
