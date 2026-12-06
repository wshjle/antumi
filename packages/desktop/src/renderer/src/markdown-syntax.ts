import remarkBreaks from 'remark-breaks'
import remarkCjkFriendly from 'remark-cjk-friendly'
import remarkGfm from 'remark-gfm'

// The parts of a Markdown tree an alert is found in; the rest of a node goes untouched.
type MarkdownNode = { type: string; value?: string; children?: MarkdownNode[]; data?: { hProperties?: Record<string, unknown> } }

// GitHub wants the marker on a line of its own; agents also write the text right after it.
const ALERT = /^\[!(note|tip|important|warning|caution)\](?:[ \t]*\n|[ \t]+|$)/i

// GitHub's alerts: a quote opening with [!NOTE], [!TIP], [!IMPORTANT], [!WARNING] or [!CAUTION]
// is drawn as a callout of that kind, its marker taken out of the text.
function markAlert(quote: MarkdownNode): void {
  const paragraph = quote.children?.[0]
  const text = paragraph?.type === 'paragraph' ? paragraph.children?.[0] : undefined
  if (!paragraph || text?.type !== 'text' || text.value === undefined) return
  const match = ALERT.exec(text.value)
  const kind = match?.[1]?.toLowerCase()
  if (!match || !kind) return
  text.value = text.value.slice(match[0].length)
  // A marker on a line of its own leaves an empty paragraph, which would show as a gap.
  if (text.value === '' && paragraph.children?.length === 1) quote.children?.shift()
  quote.data = { ...quote.data, hProperties: { ...quote.data?.hProperties, className: ['chat-alert'], dataAlert: kind } }
}

function remarkAlerts() {
  const walk = (node: MarkdownNode): void => {
    for (const child of node.children ?? []) {
      if (child.type === 'blockquote') markAlert(child)
      walk(child)
    }
  }
  return walk
}

const MATH_INLINE_PREFIX = '\uE000antumi-math-inline:'
const MATH_DISPLAY_PREFIX = '\uE000antumi-math-display:'
const OPEN_FENCE = /^[ \t]*(?:>[ \t]*)*([`~]{3,})([^\n]*)$/
const SLIDE_DIVIDER = /^[ \t]*<!--\s*slide\s*-->[ \t]*$/i

function findDelimited(source: string, from: number, close: string, allowNewlines: boolean): number {
  let i = from
  while (i < source.length) {
    if (!allowNewlines && source[i] === '\n') return -1
    if (allowNewlines && source[i] === '\n') {
      let k = i + 1
      while (k < source.length && (source[k] === ' ' || source[k] === '\t')) k++
      if (source[k] === '\n') return -1
    }
    if (source.startsWith(close, i)) {
      let backslashes = 0
      for (let b = i - 1; b >= from && source[b] === '\\'; b--) backslashes++
      if (backslashes % 2 === 0) return i
    }
    i++
  }
  return -1
}

// Protects LaTeX math ($...$, $$...$$, \(...\), \[...\]) as sentinel inline-code tokens before
// CommonMark parses emphasis, escapes, or GFM table pipes, while leaving fenced code, inline code,
// links, escaped \$, shell variables, and currency untouched.
export function protectMathInMarkdown(markdown: string): string {
  if (!markdown.includes('$') && !markdown.includes('\\(') && !markdown.includes('\\[')) return markdown
  let out = ''
  let i = 0
  let fence: { char: string; len: number } | null = null
  let atLineStart = true

  while (i < markdown.length) {
    if (atLineStart) {
      const lineEnd = markdown.indexOf('\n', i)
      const end = lineEnd === -1 ? markdown.length : lineEnd
      const line = markdown.slice(i, end)
      const matched = OPEN_FENCE.exec(line)
      if (fence) {
        if (matched && matched[1]?.[0] === fence.char && matched[1].length >= fence.len && matched[2]?.trim() === '') {
          fence = null
        }
        out += lineEnd === -1 ? line : `${line}\n`
        i = lineEnd === -1 ? markdown.length : lineEnd + 1
        atLineStart = true
        continue
      }
      if (matched && matched[1] && !(matched[1][0] === '`' && matched[2]?.includes('`'))) {
        fence = { char: matched[1][0]!, len: matched[1].length }
        out += lineEnd === -1 ? line : `${line}\n`
        i = lineEnd === -1 ? markdown.length : lineEnd + 1
        atLineStart = true
        continue
      }
    }
    atLineStart = false
    const ch = markdown[i]!

    if (ch === '\n') {
      out += '\n'
      i++
      atLineStart = true
      continue
    }

    // Inline code spans keep every character verbatim.
    if (ch === '`') {
      let run = 1
      while (markdown[i + run] === '`') run++
      const ticks = '`'.repeat(run)
      let close = i + run
      let found = -1
      while (close < markdown.length) {
        const idx = markdown.indexOf(ticks, close)
        if (idx === -1) break
        if (markdown[idx - 1] !== '`' && markdown[idx + run] !== '`') {
          found = idx
          break
        }
        close = idx + 1
      }
      const stop = found === -1 ? i + run : found + run
      out += markdown.slice(i, stop)
      i = stop
      if (out.endsWith('\n')) atLineStart = true
      continue
    }

    // Markdown link destinations [label](url) keep URLs with $ untouched.
    if (ch === ']' && markdown[i + 1] === '(') {
      let depth = 1
      let j = i + 2
      while (j < markdown.length && markdown[j] !== '\n' && depth > 0) {
        if (markdown[j] === '\\') { j += 2; continue }
        if (markdown[j] === '(') depth++
        else if (markdown[j] === ')') depth--
        j++
      }
      out += markdown.slice(i, j)
      i = j
      continue
    }

    // Autolinks <https://...>
    if (ch === '<' && /^(?:https?:\/\/|mailto:)/i.test(markdown.slice(i + 1, i + 12))) {
      const close = markdown.indexOf('>', i + 1)
      const lineEnd = markdown.indexOf('\n', i + 1)
      if (close !== -1 && (lineEnd === -1 || close < lineEnd)) {
        out += markdown.slice(i, close + 1)
        i = close + 1
        continue
      }
    }

    if (ch === '\\') {
      const next = markdown[i + 1]
      if (next === '(') {
        const close = findDelimited(markdown, i + 2, '\\)', false)
        const tex = close === -1 ? '' : markdown.slice(i + 2, close)
        if (close !== -1 && tex.trim()) {
          out += `\`${MATH_INLINE_PREFIX}${encodeURIComponent(tex)}\``
          i = close + 2
          continue
        }
      } else if (next === '[' && markdown[i + 2] !== '!') {
        const close = findDelimited(markdown, i + 2, '\\]', true)
        const tex = close === -1 ? '' : markdown.slice(i + 2, close)
        if (close !== -1 && markdown[close + 2] !== '(' && tex.trim()) {
          out += `\`${MATH_DISPLAY_PREFIX}${encodeURIComponent(tex)}\``
          i = close + 2
          continue
        }
      }
      if (next !== undefined) {
        out += markdown.slice(i, i + 2)
        i += 2
        if (next === '\n') atLineStart = true
        continue
      }
    }

    if (ch === '$' && markdown[i + 1] === '$' && markdown[i + 2] !== '$') {
      const close = findDelimited(markdown, i + 2, '$$', true)
      const tex = close === -1 ? '' : markdown.slice(i + 2, close)
      if (close !== -1 && tex.trim() && markdown[close + 2] !== '$') {
        out += `\`${MATH_DISPLAY_PREFIX}${encodeURIComponent(tex)}\``
        i = close + 2
        continue
      }
    }

    if (ch === '$' && markdown[i + 1] !== '$') {
      const prev = i > 0 ? markdown[i - 1]! : ''
      const next = markdown[i + 1]
      if ((!prev || !/[0-9A-Za-z$]/.test(prev)) && next && !/\s/.test(next)) {
        let j = i + 1
        let close = -1
        while (j < markdown.length && markdown[j] !== '\n' && markdown[j] !== '`') {
          if (markdown[j] === '\\') { j += 2; continue }
          if (markdown[j] === '$') {
            if (markdown[j + 1] === '$') break
            const before = markdown[j - 1]!
            const after = markdown[j + 1]
            if (!/\s/.test(before) && (!after || !/[0-9A-Za-z$]/.test(after))) {
              close = j
            }
            break
          }
          j++
        }
        if (close !== -1) {
          const tex = markdown.slice(i + 1, close)
          out += `\`${MATH_INLINE_PREFIX}${encodeURIComponent(tex)}\``
          i = close + 1
          continue
        }
      }
    }

    out += ch
    i++
  }

  return out
}

function remarkMath() {
  const walk = (node: MarkdownNode): void => {
    for (const child of node.children ?? []) {
      if (child.type === 'inlineCode' && typeof child.value === 'string') {
        if (child.value.startsWith(MATH_INLINE_PREFIX)) {
          child.value = decodeURIComponent(child.value.slice(MATH_INLINE_PREFIX.length))
          child.data = { ...child.data, hProperties: { ...child.data?.hProperties, className: ['language-math-inline'] } }
        } else if (child.value.startsWith(MATH_DISPLAY_PREFIX)) {
          child.value = decodeURIComponent(child.value.slice(MATH_DISPLAY_PREFIX.length))
          child.data = { ...child.data, hProperties: { ...child.data?.hProperties, className: ['language-math-display'] } }
        }
      }
      walk(child)
    }
  }
  return walk
}

export function splitCarouselSlides(source: string): string[] {
  const slides: string[] = []
  let current: string[] = []
  let fence: { char: string; len: number } | null = null
  for (const line of source.replace(/\r\n/g, '\n').split('\n')) {
    const matched = OPEN_FENCE.exec(line)
    if (fence) {
      if (matched && matched[1]?.[0] === fence.char && matched[1].length >= fence.len && matched[2]?.trim() === '') fence = null
      current.push(line)
      continue
    }
    if (matched && matched[1] && !(matched[1][0] === '`' && matched[2]?.includes('`'))) {
      fence = { char: matched[1][0]!, len: matched[1].length }
      current.push(line)
      continue
    }
    if (SLIDE_DIVIDER.test(line)) {
      const text = current.join('\n').trim()
      if (text) slides.push(text)
      current = []
      continue
    }
    current.push(line)
  }
  const tail = current.join('\n').trim()
  if (tail) slides.push(tail)
  return slides
}

// The Markdown a reply is read as. A newline is a line break, as it is in the agent's terminal, not
// a space. CommonMark will not close `**加粗：**正文` (punctuation inside, a letter after), which
// Chinese writes all the time: emphasis is relaxed next to CJK text, and only there. Alerts are read
// before line breaks split the marker's line from the text after it.
export const remarkPlugins = [remarkGfm, remarkAlerts, remarkMath, remarkBreaks, remarkCjkFriendly]
