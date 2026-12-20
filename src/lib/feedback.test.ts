import { describe, expect, it } from 'vitest'
import { FEEDBACK_URL } from './config'
import { feedbackHref, feedbackVisible } from './feedback'

describe('feedback link', () => {
  it('is hidden while FEEDBACK_URL is empty', () => {
    expect(feedbackVisible('')).toBe(false)
    expect(feedbackVisible('   ')).toBe(false)
    expect(feedbackHref('')).toBeNull()
  })
  it('shows for an https form or a mailto address', () => {
    expect(feedbackHref('https://forms.example.com/f/abc')).toBe('https://forms.example.com/f/abc')
    expect(feedbackVisible('mailto:fan@example.com')).toBe(true)
  })
  it('ignores anything else', () => {
    expect(feedbackVisible('http://example.com/form')).toBe(false)
    expect(feedbackVisible('javascript:alert(1)')).toBe(false)
    expect(feedbackVisible('not a url')).toBe(false)
  })
  it('matches the configured value', () => {
    expect(feedbackVisible()).toBe(feedbackHref(FEEDBACK_URL) !== null)
  })
})
