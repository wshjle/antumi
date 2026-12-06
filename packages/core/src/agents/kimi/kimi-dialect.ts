import { CODEX_IMAGE_VIEW, type ChatTodo } from '@antumi/protocol'
import { z } from 'zod'
import type { AcpDialect, AcpTodos } from '../acp/acp-dialect'

const PermissionPrompt = z.looseObject({
  toolCall: z.looseObject({
    title: z.string(),
    content: z.array(z.looseObject({
      type: z.string(),
      content: z.looseObject({ type: z.string(), text: z.string().optional() }).optional()
    })).optional()
  }),
  options: z.array(z.looseObject({ optionId: z.string() }))
})

const ContentPart = z.looseObject({
  type: z.string(),
  text: z.string().optional()
})

const TodoItem = z.looseObject({
  title: z.string().optional(),
  content: z.string().optional(),
  status: z.string().optional()
})

function createKimiTodos(): AcpTodos {
  const seenIds = new Set<string>()
  return {
    method: 'kimi/todos',
    tool(update) {
      const parsed = z.looseObject({
        toolCallId: z.string().optional(),
        title: z.string().optional(),
        rawInput: z.looseObject({ todos: z.array(TodoItem).optional() }).optional()
      }).safeParse(update).data
      if (!parsed) return null
      const isTodoTool = parsed.title === 'SetTodoList' || (parsed.toolCallId !== undefined && seenIds.has(parsed.toolCallId))
      if (!isTodoTool) return null
      if (parsed.toolCallId) seenIds.add(parsed.toolCallId)
      const items = parsed.rawInput?.todos
      if (!items?.length) return []
      return items.flatMap((entry): ChatTodo[] => {
        const label = (entry.title ?? entry.content ?? '').trim()
        if (!label) return []
        const status = entry.status === 'completed' || entry.status === 'done'
          ? 'completed'
          : entry.status === 'in_progress' || entry.status === 'in-progress'
            ? 'in_progress'
            : 'pending'
        return [{ content: label, status, activeForm: null }]
      })
    },
    update() {
      return null
    }
  }
}

export function normalizeKimiToolName(
  rawInput: unknown,
  _name: string | undefined,
  title?: string,
  _toolCallId?: string,
  _meta?: unknown,
  oldName?: string
): string | null {
  if (title?.startsWith('mcp__')) return title.replace(/^mcp__(.+?)__/, '$1.')
  if (title === 'Agent' || title === 'AgentSwarm') return 'Task'
  if (title === 'Glob' || title === 'Grep' || title === 'WebSearch') return title
  if (title === 'WebFetch' || title === 'FetchURL') return 'WebFetch'
  if (title === 'ReadMediaFile') return CODEX_IMAGE_VIEW
  if (oldName && !['other', 'tool', 'read', 'fetch'].includes(oldName)) return oldName
  const input = z.looseObject({
    subagent_type: z.string().optional(),
    prompt: z.string().optional()
  }).safeParse(rawInput).data
  if (input?.subagent_type && input.prompt) return 'Task'
  return null
}

export function unwrapKimiContentParts(rawOutput: unknown): string | null {
  if (!Array.isArray(rawOutput)) return null
  const parts = z.array(ContentPart).safeParse(rawOutput).data
  if (!parts) return null
  const texts = parts
    .filter((part) => part.type === 'text' && typeof part.text === 'string' && part.text.length > 0)
    .map((part) => (part.text ?? '').replace(/\n*<mcp-result-extras>[\s\S]*?<\/mcp-result-extras>\s*$/, ''))
    .filter(Boolean)
  return texts.join('\n')
}

export const kimiDialect: AcpDialect = {
  name: 'Kimi Code',
  idPrefix: 'kimi',
  modes: { ask: 'default', plan: 'plan', auto: 'auto', bypass: 'yolo' },
  formQuestions: true,
  streamsInputInContent: true,
  createTodos: createKimiTodos,
  // Kimi uses title rather than the optional name extension for its tool identifier, and later
  // upgrades title to a human-readable description once arguments finish streaming.
  toolName: normalizeKimiToolName,
  toolInput: (rawInput, context) => {
    if (context.resolvedName === CODEX_IMAGE_VIEW && rawInput && typeof rawInput === 'object') {
      const parsed = z.looseObject({ path: z.string().optional(), file_path: z.string().optional() }).safeParse(rawInput).data
      const filePath = parsed?.path ?? parsed?.file_path
      if (filePath) return { path: filePath }
    }
    return rawInput
  },
  toolTitle: (input, context) => {
    const parsed = z.looseObject({
      path: z.string().optional(),
      file_path: z.string().optional(),
      pattern: z.string().optional(),
      query: z.string().optional(),
      url: z.string().optional()
    }).safeParse(input).data
    if (context.resolvedName === CODEX_IMAGE_VIEW && (parsed?.path ?? parsed?.file_path)) {
      return parsed?.path ?? parsed?.file_path ?? null
    }
    if ((context.resolvedName === 'Glob' || context.resolvedName === 'Grep') && parsed?.pattern) return parsed.pattern
    if (context.resolvedName === 'WebSearch' && parsed?.query) return parsed.query
    if (context.resolvedName === 'WebFetch' && parsed?.url) return parsed.url
    if (context.title?.startsWith('Running: ')) return context.title.slice('Running: '.length).trim() || null
    return null
  },
  toolDescription: (_input, context) => {
    if (!context.rawTitle) return null
    if (context.rawTitle.startsWith('mcp__') || context.rawTitle.startsWith('Running: ')) return null
    const generic = new Set(['Bash', 'Shell', 'Read', 'ReadFile', 'Write', 'WriteFile', 'Edit', 'StrReplaceFile', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'FetchURL', 'ReadMediaFile', 'Agent', 'AgentSwarm'])
    if (generic.has(context.rawTitle) || context.rawTitle === context.title) return null
    return context.rawTitle
  },
  toolOutput: (rawOutput) => {
    const unwrapped = unwrapKimiContentParts(rawOutput)
    if (unwrapped !== null) return { text: unwrapped, exitCode: null }
    return undefined
  },
  permissionPrompt: (request) => {
    const parsed = PermissionPrompt.safeParse(request).data
    const tool = parsed?.toolCall
    const text = tool?.content?.find((entry) => entry.type === 'content' && entry.content?.type === 'text')?.content?.text
    if (!text) return null
    if (tool?.title === 'AskUserQuestion') return { kind: 'question', text }
    // ExitPlanMode exits to manual permissions, not the CLI's --auto/--yolo modes.
    if (tool?.title === 'ExitPlanMode' && parsed?.options.some((option) => option.optionId.startsWith('plan_'))) return { kind: 'plan', text, runMode: 'ask' }
    return null
  },
  startNote: (options) => options.extraDirs.length ? `此会话还包含以下项目，请按绝对路径访问；命令分别指定各项目的工作目录：\n${options.extraDirs.map((dir) => `- ${dir}`).join('\n')}` : null
}
