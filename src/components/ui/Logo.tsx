import { useId } from 'react'
import { cn } from '@/lib/cn'

/*
 * App mark: a single slanted orange band on a dark tile (the same artwork as the PWA icons
 * and favicon). The header and rail use the stacked wordmark instead; this is for places
 * that need a square mark. <LogoMark> renders SVG children in a 64x64 design space.
 */
export const LOGO_TILE_COLOR = '#0B0B0C'

export function LogoMark() {
  return <path d="M38,8 L50,8 L26,56 L14,56 Z" fill="#FB4F14" />
}

export interface LogoProps {
  /** Rendered width and height in px. */
  size?: number
  /** `tile`: dark rounded square with the mark (mark inset to 80%). `glyph`: mark only, for dark surfaces. */
  variant?: 'tile' | 'glyph'
  /** Accessible name. When omitted the logo is decorative (aria-hidden). */
  title?: string
  className?: string
}

export function Logo({ size = 28, variant = 'tile', title, className }: LogoProps) {
  const titleId = useId()
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-labelledby={title ? titleId : undefined}
      focusable="false"
    >
      {title ? <title id={titleId}>{title}</title> : null}
      {variant === 'tile' ? (
        <>
          <rect width="64" height="64" rx="14" fill={LOGO_TILE_COLOR} />
          <g transform="translate(32 32) scale(0.8) translate(-32 -32)">
            <LogoMark />
          </g>
        </>
      ) : (
        <LogoMark />
      )}
    </svg>
  )
}
