import type { AnchorHTMLAttributes } from 'react'
import { ExternalLink as ExternalIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface ExternalLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'rel'> {
  href: string
  showIcon?: boolean
}

export function ExternalLink({ href, children, className, showIcon = true, ...rest }: ExternalLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn('press-fade inline-flex items-center gap-1 text-ink-0 underline decoration-line underline-offset-4 hover:decoration-stripe', className)}
      {...rest}
    >
      {children}
      {showIcon ? <ExternalIcon aria-hidden="true" className="size-3.5 shrink-0 text-ink-2" /> : null}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
