import { describe, expect, it, vi } from 'vitest'
import { classifyFcmError, fcmMessage, fcmSender, tinted, type FcmMessage, type MessagingLike } from './fcm'
import { teamAccent } from '../../src/lib/teamColors'
import { samplePayloads } from './samples'
import type { PushPayload } from './sender'

/** Mimics firebase-admin's FirebaseMessagingError (`code` is `messaging/<code>`). */
function fbError(code: string, message = 'boom'): Error {
  return Object.assign(new Error(message), { code: `messaging/${code}`, errorInfo: { code: `messaging/${code}`, message } })
}

const TOKEN = 'abcDEF123_-:APA91bXYZ0123456789'
const score: PushPayload = { kind: 'score', title: 'CIN 7, CAR 0', body: 'Q1 9:12 · Chase 45 yd pass', tag: 'game-401873129', url: '/game/401873129', renotify: true }

describe('FCM sender', () => {
  it('builds the Android message: high priority, game_alerts channel, ttl in ms, collapse key, tag', () => {
    expect(fcmMessage(TOKEN, score, { ttl: 600, urgency: 'high', topic: 'g401873129' })).toEqual({
      token: TOKEN,
      notification: { title: 'CIN 7, CAR 0', body: 'Q1 9:12 · Chase 45 yd pass' },
      data: { url: '/game/401873129', kind: 'score' },
      android: {
        priority: 'high',
        ttl: 600_000,
        collapseKey: 'g401873129',
        notification: { channelId: 'game_alerts', tag: 'game-401873129', icon: 'ic_stat_alert', color: '#57B45A', sound: 'default', defaultVibrateTimings: true },
      },
    })
    // No topic (the test alert): no collapse key.
    expect(fcmMessage(TOKEN, samplePayloads(null)[0]!, { ttl: 60, urgency: 'normal' }).android).not.toHaveProperty('collapseKey')
  })

  it("uses the followed team's color", () => {
    const color = (id: string) => fcmMessage(TOKEN, tinted(score, id), { ttl: 60, urgency: 'high' }).android.notification.color
    expect(color('4')).toBe(teamAccent('CIN').base)
    expect(color('33')).toBe(teamAccent('BAL').base)
  })

  it('maps errors: unregistered / invalid token are gone, everything else is an error', () => {
    expect(classifyFcmError(fbError('registration-token-not-registered'))).toBe('gone')
    expect(classifyFcmError(fbError('invalid-registration-token'))).toBe('gone')
    expect(classifyFcmError(fbError('invalid-argument', 'The registration token is not a valid FCM registration token'))).toBe('gone')
    // Same code for a malformed message: never delete tokens for our own mistake.
    expect(classifyFcmError(fbError('invalid-argument', 'Invalid value at message.android.ttl'))).toBe('error')
    for (const c of ['internal-error', 'server-unavailable', 'message-rate-exceeded', 'mismatched-credential', 'third-party-auth-error', 'unknown-error'])
      expect(classifyFcmError(fbError(c)), c).toBe('error')
    expect(classifyFcmError(new Error('socket hang up'))).toBe('error')
    expect(classifyFcmError('weird')).toBe('error')
  })

  it('send returns ok / gone / error from a mocked messaging client and never logs the token', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls: FcmMessage[] = []
    let next: Error | null = null
    const messaging: MessagingLike = {
      async send(m) {
        calls.push(m)
        if (next) throw next
        return 'projects/x/messages/1'
      },
    }
    const sender = fcmSender(messaging)
    expect(await sender.send(TOKEN, score, { ttl: 600, urgency: 'high' })).toBe('ok')
    expect(calls[0]?.token).toBe(TOKEN)
    next = fbError('registration-token-not-registered')
    expect(await sender.send(TOKEN, score, { ttl: 600, urgency: 'high' })).toBe('gone')
    next = fbError('server-unavailable')
    expect(await sender.send(TOKEN, score, { ttl: 600, urgency: 'high' })).toBe('error')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('messaging/server-unavailable')
    expect(warn.mock.calls.flat().join(' ')).not.toContain(TOKEN)
    warn.mockRestore()
  })
})
