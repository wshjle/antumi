import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentUsage } from '@antumi/protocol'
import { SettingsQuotaReadout } from './SettingsQuotaReadout'

const preference = vi.hoisted((): { remaining: boolean; features: string[] } => ({ remaining: false, features: [] }))
vi.mock('../preferences', () => ({ usePreferences: (select: (state: { usageDisplay: 'used' | 'remaining' }) => unknown) => select({ usageDisplay: preference.remaining ? 'remaining' : 'used' }) }))
vi.mock('../core-store', () => ({ useCore: (select: (state: { rpc: { features: string[] } }) => unknown) => select({ rpc: { features: preference.features } }) }))
const now = 1_800_000_000_000
const usage: AgentUsage = { agent: 'codex', status: 'ok', plan: 'team', error: null, updatedAt: now, resetCredits: null,
  windows: [{ kind: 'session', model: null, usedPercent: 90, windowMinutes: 300, resetsAt: now + 3_600_000 }] }
const render = (value?: AgentUsage) => renderToStaticMarkup(createElement(SettingsQuotaReadout, { usage: value }))
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(now); preference.remaining = false; preference.features.length = 0 })
afterEach(() => vi.useRealTimers())

describe('settings quota readings', () => {
  it('never presents missing or signed-out readings as zero usage', () => {
    expect(render()).toContain('还没有额度数据')
    expect(render()).not.toContain('<meter')
    expect(render({ ...usage, status: 'signed-out' })).toContain('未登录')
    expect(render({ ...usage, status: 'signed-out' })).not.toContain('<meter')
  })
  it('keeps urgency based on spent quota when the display changes to remaining', () => {
    preference.remaining = true
    const html = render(usage)
    expect(html).toContain('data-level="critical"')
    expect(html).toContain('value="10"')
    expect(html).toContain('剩 10%')
  })
  it('links to the Kimi subscription page when only short-term readings are available', () => {
    const kimi = { ...usage, agent: 'kimi' } as const
    const html = render(kimi)
    expect(html).toContain('href="https://www.kimi.com/membership/subscription?tab=quota"')
    expect(html).toContain('在订阅页查看月额度')
    expect(html).toContain('5h 已用 90%')
    expect(render(usage)).not.toContain('在订阅页查看月额度')
    expect(render({ ...kimi, status: 'signed-out' })).not.toContain('在订阅页查看月额度')
  })
  it('shows a reported monthly total directly, including zero usage', () => {
    const html = render({ ...usage, agent: 'kimi', windows: [
      ...usage.windows, { kind: 'monthly', model: null, usedPercent: 0, windowMinutes: 43_200, resetsAt: null }
    ] })
    expect(html).toContain('本月 已用 0%')
    expect(html).not.toContain('在订阅页查看月额度')
  })
  it('preserves the precision of a web subscription in used and remaining display modes', () => {
    const reading: AgentUsage = { ...usage, agent: 'kimi', windows: [
      ...usage.windows, { kind: 'monthly', model: null, usedPercent: 26.87, windowMinutes: 43_200, resetsAt: null, source: 'subscription-page' }
    ] }
    expect(render(reading)).toContain('本月 已用 26.87%')
    preference.remaining = true
    expect(render(reading)).toContain('本月 剩 73.13%')
  })
  it('offers to connect the official page and explains when the two logins differ', () => {
    preference.features.push('subscription-quota-page')
    const html = render({ ...usage, agent: 'kimi', subscriptionAccountMismatch: true })
    expect(html).toContain('连接订阅页以显示月额度')
    expect(html).toContain('网页与 CLI 的 Kimi 账号不同')
    expect(html).not.toContain('本月 已用')
  })
  it('marks retained readings as outdated after a refresh or authentication failure', () => {
    expect(render({ ...usage, status: 'error', error: 'auth-expired' })).toContain('登录已过期')
    expect(render({ ...usage, status: 'error', error: 'network' })).toContain('刷新失败')
    expect(render({ ...usage, status: 'error', error: 'network' })).toContain('<meter')
  })
  it('does not show a spent meter once the window is past its reset time', () => {
    const html = render({ ...usage, windows: [{ kind: 'session', model: null, usedPercent: 90, windowMinutes: 300, resetsAt: now - 1 }] })
    expect(html).toContain('即将重置')
    expect(html).not.toContain('<meter')
  })
})
