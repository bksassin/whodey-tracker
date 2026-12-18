import { describe, it, expect, vi } from 'vitest'
import { GeoError, isValidZip, lookupZip, normalizeZip, parseZippopotam, resolveFromZip } from './geo'

const okBody = {
  'post code': '45202',
  country: 'United States',
  places: [{ 'place name': 'Cincinnati', longitude: '-84.502', latitude: '39.1072', state: 'Ohio', 'state abbreviation': 'OH' }],
}

function mockFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
}

describe('zip validation', () => {
  it('accepts 5-digit and ZIP+4', () => {
    expect(normalizeZip('45202')).toBe('45202')
    expect(normalizeZip(' 45202-1234 ')).toBe('45202')
    expect(normalizeZip('452021234')).toBe('45202')
  })
  it('rejects bad input', () => {
    for (const z of ['', '4520', '452022', 'abcde', '45 202', '00000']) expect(isValidZip(z)).toBe(false)
  })
})

describe('lookupZip', () => {
  it('maps a Zippopotam response', async () => {
    const f = mockFetch(200, okBody)
    const r = await lookupZip('45202', { fetchImpl: f as unknown as typeof fetch })
    expect(f).toHaveBeenCalledWith('https://api.zippopotam.us/us/45202', expect.anything())
    expect(r).toEqual({ zip: '45202', lat: 39.1072, lon: -84.502, city: 'Cincinnati', state: 'OH' })
    expect(resolveFromZip(r).market.id).toBe('cincinnati')
    expect(resolveFromZip(r).label).toBe('Cincinnati, OH market (nearest to 45202)')
  })
  it('rejects invalid ZIP without fetching', async () => {
    const f = mockFetch(200, okBody)
    await expect(lookupZip('12', { fetchImpl: f as unknown as typeof fetch })).rejects.toMatchObject({ code: 'invalid' })
    expect(f).not.toHaveBeenCalled()
  })
  it('404 -> not_found', async () => {
    await expect(lookupZip('99999', { fetchImpl: mockFetch(404, {}) as unknown as typeof fetch })).rejects.toMatchObject({ code: 'not_found' })
  })
  it('network failure -> network', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const err = await lookupZip('45202', { fetchImpl: f as unknown as typeof fetch }).catch((e) => e)
    expect(err).toBeInstanceOf(GeoError)
    expect(err.code).toBe('network')
  })
  it('5xx -> network', async () => {
    await expect(lookupZip('45202', { fetchImpl: mockFetch(503, {}) as unknown as typeof fetch })).rejects.toMatchObject({ code: 'network' })
  })
  it('bad shape -> bad_response', () => {
    expect(() => parseZippopotam('45202', { places: [] })).toThrow(GeoError)
    expect(() => parseZippopotam('45202', { places: [{ latitude: 'x', longitude: '1' }] })).toThrow(GeoError)
    expect(() => parseZippopotam('45202', null)).toThrow(GeoError)
  })
})
