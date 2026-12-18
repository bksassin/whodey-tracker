import { useId } from 'react'
import { cn } from '@/lib/cn'

/*
 * App logo. To swap the artwork, replace ONLY <LogoMark> below: it must render SVG
 * children drawn in a 64x64 design space, sized to sit on a dark background.
 * <Logo> (header, rail) wraps it in the tile/viewBox and never needs to change.
 *
 * Current artwork: TEMPORARY PLACEHOLDER ("Band B": orange band behind a cream B).
 */
export const LOGO_TILE_COLOR = '#0B0B0C'

export function LogoMark() {
  return (
    <g transform="translate(32 32) scale(0.98) translate(-36 -33)">
      <path d="M44,4 L58,4 L28,62 L14,62 Z" fill="#FB4F14" />
      <path
        fill="#F5F5F4"
        fillRule="evenodd"
        d="M14,8 H36 C47,8 54,14 54,22 C54,27.5 51,31.5 46,33 C52.5,34.5 57,39 57,45 C57,53 49.5,58 38,58 H14 Z M26,18 H35 C39.5,18 42,20 42,23.5 C42,27 39.5,29 35,29 H26 Z M26,38 H37 C41.5,38 44.5,40.5 44.5,44.5 C44.5,48.5 41.5,50 37,50 H26 Z"
      />
    </g>
  )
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
