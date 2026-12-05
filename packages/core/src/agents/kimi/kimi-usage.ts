import type { UsageWindow } from '@antumi/protocol'
import { z } from 'zod'
import { agentCliAccess } from '../../agent-cli-access'
import { findOnPath } from '../../environment-check'
import { UsageFetchError, type UsageReading } from '../../usage-source'
import { withKimiApi } from './kimi-api'
import { kimiVersion, kimiCompatible } from './kimi-cli'

const Entry = z.object({ usedRatio: z.number().finite(), resetAt: z.string().nullish() })
const ManagedUsage = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ok'), quota: z.object({ usages: z.object({ limit5h: Entry.optional(), limit7d: Entry.optional(), monthTotal: Entry.optional() }) }) }),
  z.object({ kind: z.literal('error'), message: z.string(), status: z.number().optional() })
])

export function kimiSubscription(raw: unknown): UsageReading {
  const result = ManagedUsage.parse(raw)
  if (result.kind === 'error') {
    if (/^No token for .*Run \/login/i.test(result.message)) return { signedIn: false }
    const expired = result.status === 401 || result.status === 403 || /re-login required|token.*revoked/i.test(result.message)
    throw new UsageFetchError(expired ? 'auth-expired' : 'request-failed', 'Kimi subscription unavailable')
  }
  const windows: UsageWindow[] = []
  function add(kind: UsageWindow['kind'], minutes: number, entry?: z.infer<typeof Entry>) {
    if (!entry) return
    const reset = Date.parse(entry.resetAt ?? '')
    windows.push({ kind, model: null, windowMinutes: minutes, resetsAt: Number.isFinite(reset) ? reset : null, usedPercent: Math.min(100, Math.max(0, entry.usedRatio * 100)) })
  }
  const { limit5h, limit7d, monthTotal } = result.quota.usages
  add('session', 300, limit5h)
  add('weekly', 10_080, limit7d)
  add('monthly', 43_200, monthTotal)
  return { signedIn: true, windows, plan: null }
}

export async function readKimiSubscription(): Promise<UsageReading> {
  return agentCliAccess.use('kimi', async () => {
    const command = await findOnPath('kimi', process.env.PATH ?? '', process.platform)
    if (!command) return { signedIn: false }
    const version = await kimiVersion(command)
    if (!version) throw new UsageFetchError('request-failed', 'Could not read the Kimi Code version')
    if (!kimiCompatible(version)) return { signedIn: false }
    return withKimiApi(command, async (get) => kimiSubscription(await get('oauth/usage')))
  })
}
