import { describe, expect, it, vi } from 'vitest'
import { executionUsage, type AgentUsage } from '@antumi/protocol'
import { kimiSubscription, kimiSubscriptionWithPage } from './kimi-usage'
import { kimiModels } from './kimi-models'

describe('Kimi Code local API', () => {
  const shortTerm = { kind: 'ok', quota: { usages: { limit5h: { usedRatio: 0.09 }, limit7d: { usedRatio: 0.12 } } } }
  const page = { globalId: 'same-account', usedPercent: 26.87, resetsAt: null }
  const get = async (route: string) => route === 'oauth/usage' ? shortTerm : { kind: 'ok', userInfo: { globalId: 'same-account' } }

  it('adds the signed-in subscription page total alongside the two CLI windows', async () => {
    expect(await kimiSubscriptionWithPage(get, async () => page)).toMatchObject({ windows: [
      { kind: 'session' }, { kind: 'weekly' }, { kind: 'monthly', usedPercent: 26.87, source: 'subscription-page' }
    ] })
  })

  it('keeps short-term quota available when the page is offline, signed out or belongs to another account', async () => {
    const native = kimiSubscription(shortTerm)
    expect(await kimiSubscriptionWithPage(get, async () => null)).toEqual(native)
    expect(await kimiSubscriptionWithPage(get, async () => { throw new Error('offline') })).toEqual(native)
    expect(await kimiSubscriptionWithPage(get, async () => ({ ...page, globalId: 'other-account' }))).toEqual({ ...native, subscriptionAccountMismatch: true })
    expect(await kimiSubscriptionWithPage(async (route) => route === 'oauth/usage' ? shortTerm : {}, async () => page)).toEqual(native)
  })

  it('prefers the CLI monthly total even at zero and skips the page while signed out', async () => {
    const fetchPage = vi.fn(async () => page)
    const reported = { kind: 'ok', quota: { usages: { monthTotal: { usedRatio: 0 } } } }
    expect(await kimiSubscriptionWithPage(async () => reported, fetchPage)).toEqual(kimiSubscription(reported))
    const signedOut = { kind: 'error', message: 'No token for "kimi-code". Run /login to authenticate.' }
    expect(await kimiSubscriptionWithPage(async () => signedOut, fetchPage)).toEqual({ signedIn: false })
    expect(fetchPage).not.toHaveBeenCalled()
  })

  it('reads only quota windows returned for the subscription, keeping monthly usage distinct from its breakdown', () => {
    const resetAt = '2026-12-24T10:00:00Z'
    const result = kimiSubscription({ kind: 'ok', quota: { usages: {
      limit5h: { usedRatio: 0, resetAt }, monthTotal: { usedRatio: 1.02, resetAt },
      monthCode: { usedRatio: 0.25 }
    } } })
    expect(result).toEqual({ signedIn: true, plan: null, windows: [
      { kind: 'session', model: null, usedPercent: 0, windowMinutes: 300, resetsAt: Date.parse(resetAt) },
      { kind: 'monthly', model: null, usedPercent: 100, windowMinutes: 43200, resetsAt: Date.parse(resetAt) }
    ] })
    if (!result.signedIn) throw new Error('expected subscription')
    const reading: AgentUsage = { agent: 'kimi', ...result, status: 'ok', updatedAt: 0, error: null, resetCredits: null }
    expect(executionUsage(reading)).toBeUndefined()
    expect(executionUsage({ ...reading, agent: 'codex' })).toBeDefined()
  })

  it('keeps missing login, expired credentials and temporary failures distinct', () => {
    expect(kimiSubscription({ kind: 'error', message: 'No token for "kimi-code". Run /login to authenticate.' })).toEqual({ signedIn: false })
    expect(() => kimiSubscription({ kind: 'error', message: 'rejected', status: 401 })).toThrow(expect.objectContaining({ code: 'auth-expired' }))
    expect(() => kimiSubscription({ kind: 'error', message: 'timeout' })).toThrow(expect.objectContaining({ code: 'request-failed' }))
    expect(kimiSubscription({ kind: 'ok', quota: { usages: {} } })).toEqual({ signedIn: true, plan: null, windows: [] })
  })

  it('uses configured registry IDs and the CLI thinking choices without opening a chat', () => {
    const models = kimiModels({ items: [
      { model: 'alias', display_name: 'Custom', max_context_size: 8192, capabilities: ['always_thinking'], support_efforts: ['low', 'high'] },
      { model: 'kimi-code', max_context_size: 65536 },
      { model: 'plain', max_context_size: 32768 }
    ] }, { default_model: 'alias' })?.models
    expect(models).toMatchObject([
      { id: 'alias', label: 'Custom', isDefault: true, efforts: ['low', 'high'] },
      { id: 'kimi-code', isDefault: false, efforts: ['off', 'on'] },
      { id: 'plain', efforts: [] }
    ])
  })
})
