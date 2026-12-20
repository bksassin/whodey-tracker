import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const mode = vi.hoisted(() => ({ simple: false }))
vi.mock('@/store/settings', async (orig) => ({ ...(await orig<typeof import('@/store/settings')>()), useSimpleMode: () => mode.simple }))

import { Term, TermText } from './Term'

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const buttons = (h: string) => h.match(/<button/g)?.length ?? 0

describe('Term', () => {
  it('renders plain text when "New to football" is off', () => {
    mode.simple = false
    expect(html(createElement(Term, { id: 'red-zone' }))).toBe('Red zone')
    expect(html(createElement(Term, { id: 'spread' }, 'CIN -3.5'))).toBe('CIN -3.5')
  })
  it('renders an explain button when on', () => {
    mode.simple = true
    const h = html(createElement(Term, { id: 'red-zone' }))
    expect(h).toMatch(/^<button type="button" aria-haspopup="dialog"/)
    expect(h).toContain('Red zone<span class="sr-only"> (explain)</span>')
  })
})

describe('TermText', () => {
  it('wraps the first match of each phrase, in order', () => {
    mode.simple = true
    const h = html(createElement(TermText, { text: 'Bengals have the ball in the red zone, 15 yards from the end zone.', terms: { 'end zone': 'end-zone', 'red zone': 'red-zone' } }))
    expect(buttons(h)).toBe(2)
    expect(h.replace(/<[^>]+>/g, '').replace(/ \(explain\)/g, '')).toBe('Bengals have the ball in the red zone, 15 yards from the end zone.')
    expect(h.indexOf('red zone')).toBeLessThan(h.indexOf('end zone'))
  })
  it('skips missing and overlapping phrases', () => {
    mode.simple = true
    const h = html(createElement(TermText, { text: 'Tied at halftime.', terms: { overtime: 'overtime', halftime: 'halftime', half: 'halftime' } }))
    expect(buttons(h)).toBe(1)
  })
  it('is plain text when off', () => {
    mode.simple = false
    expect(html(createElement(TermText, { text: 'Tied at halftime.', terms: { halftime: 'halftime' } }))).toBe('Tied at halftime.')
  })
})
