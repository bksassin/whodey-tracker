import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type CardVariant = 'default' | 'hero' | 'elevated'

const variants: Record<CardVariant, string> = {
  default: 'bg-bg-1 border border-line shadow-card',
  elevated: 'bg-bg-2 border border-line shadow-elevated',
  hero: 'relative overflow-hidden bg-bg-1 border border-line shadow-elevated isolate',
}

type CardProps<T extends ElementType> = {
  as?: T
  variant?: CardVariant
  padded?: boolean
  children?: ReactNode
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'children'>

export function Card<T extends ElementType = 'section'>({ as, variant = 'default', padded = true, className, children, ...rest }: CardProps<T>) {
  const Comp: ElementType = as ?? 'section'
  return (
    <Comp className={cn('rounded-card', variants[variant], padded && 'p-4 sm:p-5', className)} {...rest}>
      {children}
    </Comp>
  )
}
