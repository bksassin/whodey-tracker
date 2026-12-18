import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'

export const buttonStyles = (variant: ButtonVariant = 'primary', size: 'md' | 'sm' = 'md', block = false) =>
  cn(
    'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-card font-semibold select-none',
    'transition-colors disabled:pointer-events-none disabled:opacity-50',
    size === 'md' ? 'px-4 text-sm' : 'px-3 text-[13px]',
    block && 'w-full',
    variant === 'primary' && 'bg-stripe text-bg-0 hover:bg-[#ff6a35] active:bg-stripe-deep',
    variant === 'secondary' && 'border border-line bg-bg-2 text-ink-0 hover:border-ink-2 active:bg-bg-1',
    variant === 'ghost' && 'text-ink-1 hover:bg-bg-2 hover:text-ink-0',
  )

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  block?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', block, className, type = 'button', ...rest },
  ref,
) {
  return <button ref={ref} type={type} className={cn(buttonStyles(variant, size, block), className)} {...rest} />
})
