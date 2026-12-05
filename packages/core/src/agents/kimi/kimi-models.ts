import type { ChatCatalog, EnvironmentCheck } from '@antumi/protocol'
import { z } from 'zod'
import { withKimiApi } from './kimi-api'

const Auth = z.object({
  models_ready: z.boolean(),
  managed_provider: z.object({ status: z.enum(['authenticated', 'expired', 'revoked', 'unauthenticated']) }).nullable()
})

export function readKimiConfiguration(command: string): Promise<Pick<EnvironmentCheck, 'signedIn' | 'nativeModelsReady'>> {
  return withKimiApi(command, async (get) => {
    const auth = Auth.parse(await get('auth'))
    // Older clients can start a chat with unknown login status, including a native provider.
    const signedIn = auth.managed_provider?.status === 'authenticated' ? true : auth.models_ready ? null : false
    return { signedIn, nativeModelsReady: auth.models_ready }
  })
}

const Models = z.object({ items: z.array(z.object({
  model: z.string(), display_name: z.string().optional(), max_context_size: z.number().int().nonnegative(),
  capabilities: z.array(z.string()).default([]), support_efforts: z.array(z.string()).default([])
})) })
const Config = z.object({ default_model: z.string().nullish() })

export function kimiModels(raw: unknown, config: unknown): ChatCatalog | null {
  const defaultModel = Config.parse(config).default_model
  const models = Models.parse(raw).items.map((item) => {
    // Match the CLI's ACP thinking picker, including models with a simple on/off switch.
    const always = item.capabilities.includes('always_thinking')
    const thinking = always || item.capabilities.includes('thinking') || /thinking|reason/i.test(item.model) || ['kimi-for-coding', 'kimi-code'].includes(item.model)
    const levels = item.support_efforts.length ? item.support_efforts.filter((level) => level !== 'off') : ['on']
    const efforts = thinking ? [...(always ? [] : ['off']), ...levels] : []
    return { id: item.model, label: item.display_name ?? item.model, description: null, efforts, isDefault: item.model === defaultModel, contextWindow: item.max_context_size || null }
  })
  return models.length ? { models } : null
}

export function readKimiModels(command: string): Promise<ChatCatalog | null> {
  return withKimiApi(command, async (get) => {
    const [models, config] = await Promise.all([get('models'), get('config')])
    return kimiModels(models, config)
  })
}
