import { describe, expect, it } from 'vitest'
import type { TipTier } from '@/lib/config'
import { liveTiers, tipsVisible } from './tips'

const tier = (amount: number, url: string): TipTier => ({ amount, name: 'x', blurb: 'y', url })

describe('tips', () => {
  it('only counts Stripe links as live', () => {
    const tiers = [tier(3, 'https://buy.stripe.com/abc'), tier(5, ''), tier(10, 'https://example.com/pay')]
    expect(liveTiers(tiers).map((t) => t.amount)).toEqual([3])
  })
  it('hides the button in production until a link is set, shows it on local dev', () => {
    const none = [tier(3, ''), tier(5, '')]
    expect(tipsVisible(none, 'whodey-tracker.web.app')).toBe(false)
    expect(tipsVisible(none, 'localhost')).toBe(true)
    expect(tipsVisible([tier(3, 'https://buy.stripe.com/abc')], 'whodey-tracker.web.app')).toBe(true)
  })
})
