import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown from 'react-markdown'
import { describe, expect, it } from 'vitest'
import { protectMathInMarkdown, remarkPlugins, splitCarouselSlides } from './markdown-syntax'

const render = (text: string) => renderToStaticMarkup(createElement(Markdown, { remarkPlugins }, protectMathInMarkdown(text)))

describe('reply markdown', () => {
  it('bolds a Chinese label that ends in punctuation and runs straight into the text', () => {
    expect(render('1. **逐行对齐：**每一行的分支图只画到这一行。')).toContain('<strong>逐行对齐：</strong>每一行')
    expect(render('**验证：**新增 2 个测试')).toContain('<strong>验证：</strong>新增')
    expect(render('Antumi 的**「本月」**窗口')).toContain('<strong>「本月」</strong>窗口')
  })
  it('leaves English emphasis to CommonMark', () => {
    expect(render('**Note:** done')).toContain('<strong>Note:</strong> done')
    expect(render('a**b**c and snake_case_name')).toContain('a<strong>b</strong>c and snake_case_name')
  })
  it('draws a GitHub alert as a callout of its kind, without its marker', () => {
    const html = render('> [!WARNING]\n> 0.14.4 之前的会话，截图仍会显示两张。')
    expect(html).toContain('<blockquote class="chat-alert" data-alert="warning">')
    expect(html).toContain('0.14.4 之前的会话')
    expect(html).not.toContain('[!WARNING]')
    // The marker's own line leaves no empty paragraph behind.
    expect(html).not.toContain('<p></p>')
    expect(render('> [!tip] 先实测再改')).toContain('<blockquote class="chat-alert" data-alert="tip">\n<p>先实测再改</p>')
  })
  it('leaves a plain quote, or one with an unknown marker, a quote', () => {
    expect(render('> 普通引用')).toContain('<blockquote>')
    expect(render('> [!HINT] 不是 GitHub 的类型')).toContain('<blockquote>\n<p>[!HINT] 不是 GitHub 的类型</p>')
  })
  it('protects inline and display math (including underscores and GFM table pipes) without touching prices, shell variables, or code', () => {
    const html = render('其中$a_1 + b_2$与 \\(x^2\\) 满足：\n$$E = mc^2$$\n| 指标 | 公式 |\n| --- | --- |\n| 范数 | $\\|x\\|_2 = |x|$ |')
    expect(html).toContain('<code class="language-math-inline">a_1 + b_2</code>')
    expect(html).toContain('<code class="language-math-inline">x^2</code>')
    expect(html).toContain('<code class="language-math-display">E = mc^2</code>')
    expect(html).toContain('<code class="language-math-inline">\\|x\\|_2 = |x|</code>')

    const literal = render('Cost is $100 and $200, range $100-$200, escaped \\$5 to \\$10, env `$HOME` and $PATH:$HOME, [url](https://example.com/$a/$b).')
    expect(literal).not.toContain('language-math-')
    expect(literal).toContain('$100 and $200')
    expect(literal).toContain('$5 to $10')
  })
  it('splits carousel slides on <!-- slide --> without splitting inside nested code fences', () => {
    const slides = splitCarouselSlides([
      'First slide',
      '<!-- slide -->',
      '```md',
      '<!-- slide -->',
      '```',
      '<!-- slide -->',
      'Third slide'
    ].join('\n'))
    expect(slides).toEqual(['First slide', '```md\n<!-- slide -->\n```', 'Third slide'])
  })
})
