import { z } from 'zod'
import type { ChatQuestion } from '@antumi/protocol'
import { Rejection } from './rejection'

const FormChoice = z.looseObject({
  const: z.string(),
  title: z.string().optional(),
  description: z.string().nullish()
})

const FormField = z.looseObject({
  type: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  oneOf: z.array(FormChoice).optional(),
  enum: z.array(z.string()).optional(),
  items: z.looseObject({
    anyOf: z.array(FormChoice).optional(),
    oneOf: z.array(FormChoice).optional()
  }).optional()
})

export const ElicitationFormSchema = z.looseObject({
  properties: z.record(z.string(), FormField)
})

export const ElicitationFormRequest = z.looseObject({
  mode: z.enum(['form', 'openai/form', 'openaiForm']).optional(),
  message: z.string(),
  requestedSchema: ElicitationFormSchema
})

export function parseElicitationQuestions(
  params: unknown,
  options?: { fieldTitles?: boolean; otherSuffix?: string; allowFreeText?: boolean }
): ChatQuestion[] | null {
  const parsed = ElicitationFormRequest.safeParse(params)
  if (!parsed.success) return null
  const { message, requestedSchema } = parsed.data
  const entries = Object.entries(requestedSchema.properties)
  const otherSuffix = options?.otherSuffix
  const fields = entries.flatMap(([field, schema]) => {
    const many = schema.items?.anyOf ?? schema.items?.oneOf
    const choices = schema.oneOf ?? many ?? schema.enum?.map((value) => ({ const: value, title: value, description: null }))
    if (choices?.length) {
      const prefix = otherSuffix ? field + otherSuffix : null
      const other = prefix ? entries.find(([key, candidate]) => {
        if (!key.startsWith(prefix) || !/^_*$/.test(key.slice(prefix.length))) return false
        if (candidate.type !== 'string' || candidate.enum || candidate.oneOf || candidate.items) return false
        if (key === prefix && candidate.title === 'Other (type your own)') return true
        return Boolean(schema.title && candidate.title?.startsWith(schema.title + ' — ')
          && (candidate.description === 'Your own answer instead' || candidate.description === 'Another answer, added to those checked'))
      }) : undefined
      const freeTextField = other?.[0] ?? (false as const)
      return [{ field, schema, choices, many: many !== undefined, freeTextField }]
    }
    if (schema.type === 'string' && otherSuffix && field.endsWith(otherSuffix) && !Object.hasOwn(requestedSchema.properties, field.slice(0, -otherSuffix.length))) {
      return [{ field, schema, choices: [], many: false, freeTextField: field }]
    }
    if (schema.type === 'string' && options?.allowFreeText) {
      return [{ field, schema, choices: [], many: false, freeTextField: field }]
    }
    return []
  })
  if (!fields.length) return null
  const titled = options?.fieldTitles === true
  const messageLines = message.split('\n').map((line) => line.trim()).filter(Boolean)
  const splitMessage = fields.length > 1 && messageLines.length === fields.length
  return fields.map(({ field, schema, choices, many, freeTextField }, index) => ({
    id: field,
    header: titled ? '' : schema.title ?? '',
    question: choices.length === 0 && fields.length === 1
      ? schema.description ?? schema.title ?? message
      : titled
        ? schema.title ?? schema.description ?? message
        : fields.length > 1
          ? schema.description ?? (splitMessage ? messageLines[index] : undefined) ?? schema.title ?? message
          : message,
    options: choices.map((choice) => ({
      id: choice.const,
      label: choice.title ?? choice.const,
      description: choice.description ?? null
    })),
    multiSelect: many,
    freeTextField
  }))
}

export function buildElicitationFormContent(
  questions: readonly ChatQuestion[],
  answers: Readonly<Record<string, string[]>> | undefined
): Record<string, string | string[]> {
  const fields: Array<[string, string | string[]]> = []
  for (const question of questions) {
    const other = question.freeTextField
    const picked = other === question.id ? [] : answers?.[question.id] ?? []
    const typed = other ? answers?.[other] ?? [] : []
    if (picked.some((value) => !question.options.some((option) => (option.id ?? option.label) === value))) {
      throw new Rejection('chat-option-invalid', '请选择提供的一个回答')
    }
    if (other && typed.length) {
      const text = typed[0]?.trim()
      if (typed.length !== 1 || !text || (!question.multiSelect && picked.length)) {
        throw new Rejection('chat-option-invalid', '请提交一个自填答案')
      }
      fields.push([other, text])
    }
    if (question.multiSelect) fields.push([question.id, picked])
    else if (picked.length === 1 && picked[0] !== undefined) fields.push([question.id, picked[0]])
    else if (!typed.length) throw new Rejection('chat-option-invalid', '每个问题请选择一个回答')
  }
  return Object.fromEntries(fields)
}

export function readElicitationFormAnswers(result: unknown): { answered: boolean; answers: Record<string, string[]> | null } {
  const parsed = z.looseObject({
    action: z.string(),
    content: z.record(z.string(), z.unknown()).nullish()
  }).safeParse(result)
  if (!parsed.success || parsed.data.action !== 'accept' || !parsed.data.content) {
    return { answered: false, answers: null }
  }
  const answers: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(parsed.data.content)) {
    if (typeof value === 'string' && value) answers[key] = [value]
    else if (Array.isArray(value)) answers[key] = value.flatMap((entry) => (typeof entry === 'string' ? [entry] : []))
  }
  return { answered: Object.keys(answers).length > 0, answers }
}
