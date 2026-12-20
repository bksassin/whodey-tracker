import { FEEDBACK_URL } from './config'

/** The feedback link when it is set to a usable https: or mailto: address, else null (the row and link stay hidden). */
export function feedbackHref(url: string = FEEDBACK_URL): string | null {
  const u = url.trim()
  if (!u) return null
  try {
    const p = new URL(u)
    return p.protocol === 'https:' || p.protocol === 'mailto:' ? u : null
  } catch {
    return null
  }
}

export const feedbackVisible = (url: string = FEEDBACK_URL): boolean => feedbackHref(url) !== null
