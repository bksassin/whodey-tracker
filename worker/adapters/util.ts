// Small defensive readers for untyped upstream JSON. Upstream shapes are undocumented and
// drift between endpoints, so adapters read through these instead of trusting structure.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Raw = any

export function arr(x: unknown): Raw[] {
  return Array.isArray(x) ? x : []
}
export function str(x: unknown): string | null {
  if (typeof x === 'string') return x
  if (typeof x === 'number' && Number.isFinite(x)) return String(x)
  return null
}
export function num(x: unknown): number | null {
  if (typeof x === 'number' && Number.isFinite(x)) return x
  if (typeof x === 'string' && x.trim() !== '' && Number.isFinite(Number(x))) return Number(x)
  return null
}
export function int(x: unknown): number | null {
  const n = num(x)
  return n === null ? null : Math.trunc(n)
}
export function bool(x: unknown): boolean | null {
  return typeof x === 'boolean' ? x : null
}
/** ESPN dates look like "2026-12-20T18:00Z"; normalize to full ISO. */
export function iso(x: unknown): string | null {
  const s = str(x)
  if (!s) return null
  const t = Date.parse(s)
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}
export function nowIso(): string {
  return new Date().toISOString()
}
