import { afterEach, describe, expect, it, vi } from 'vitest'
import { readKimiQuotaDocument } from './kimi-quota-document.js'

function row(label: string, percent: string, section = '') {
  const heading = { textContent: label }
  return { firstElementChild: heading, children: [heading, { textContent: percent }], closest: () => ({ innerText: section }) }
}

function page(rows: ReturnType<typeof row>[], globalId: string | null = 'account') {
  vi.useFakeTimers()
  vi.stubGlobal('location', new URL('https://www.kimi.com/membership/subscription?tab=quota'))
  vi.stubGlobal('document', { querySelectorAll: (selector: string) => selector === '.usage-section-title' ? rows : [] })
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'msh_apm_global_user_id' ? globalId : null })
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('Kimi subscription page', () => {
  it('reads just the labeled total and the reset date from its own section', async () => {
    page([row('5 小时用量', '8.93%'), row('总使用量', '26.87%', 'Kimi\nCode\n2026-12-27 22:45 后重置'), row('7 天用量', '11.55%')])
    expect(await readKimiQuotaDocument()).toEqual({ globalId: 'account', usedPercent: 26.87, resetsAt: Date.parse('2026-12-27T22:45') })
  })

  it('waits for the total to render, including a new cycle at zero', async () => {
    const rows = [row('5 小时用量', '50%')]
    page(rows)
    const reading = readKimiQuotaDocument()
    rows.push(row('Total usage', '0%'))
    await vi.advanceTimersByTimeAsync(250)
    expect(await reading).toEqual({ globalId: 'account', usedPercent: 0, resetsAt: null })
  })

  it.each([
    [row('剩余额度', '63%')], [row('总使用量', '—')], [row('总使用量', '120%')], [row('总使用量', '4%'), row('总使用量', '5%')]
  ])('leaves ambiguous or unreadable totals out', async (...rows) => {
    page(rows)
    const reading = readKimiQuotaDocument()
    await vi.advanceTimersByTimeAsync(8000)
    expect(await reading).toBeNull()
  })

  it('requires both the official page and its signed-in account identifier', async () => {
    page([row('总使用量', '2%')], null)
    const reading = readKimiQuotaDocument()
    await vi.advanceTimersByTimeAsync(8000)
    expect(await reading).toBeNull()
    vi.stubGlobal('location', new URL('https://example.org/membership/subscription'))
    expect(await readKimiQuotaDocument()).toBeNull()
  })
})
