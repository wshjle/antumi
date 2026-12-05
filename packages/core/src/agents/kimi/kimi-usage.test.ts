import { describe, expect, it } from 'vitest'
import { executionUsage, type AgentUsage } from '@antumi/protocol'
import { kimiSubscription } from './kimi-usage'
import { kimiModels } from './kimi-models'

describe('Kimi Code local API', () => {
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
