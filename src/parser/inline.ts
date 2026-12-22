import type { InlineMathPart } from './types'
import { parseLatex } from './parser'

/**
 * 行内混排：把 $...$ 之间的内容按公式解析，其余保留为普通文字。
 * 用于「模板步骤 / 适用条件 / 补充说明 / 对照表」这类中文里夹着公式的段落，
 * 避免把 e^{v ln u} 原样显示成一行乱码。
 *
 * 规则与 Compendium 线上行为保持一致：只识别单美元符配对，不处理 \$ 转义；
 * 未闭合的单个 $ 原样留在文本里。
 */
export function parseInlineMath(source: string | null | undefined): InlineMathPart[] {
  const text = source ?? ''
  const parts: InlineMathPart[] = []
  const pattern = /\$([^$]+)\$/g
  let cursor = 0
  let id = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) {
      parts.push({ id: id++, type: 'text', text: text.slice(cursor, match.index) })
    }
    const latex = match[1]
    parts.push({ id: id++, type: 'math', latex, node: parseLatex(latex) })
    cursor = match.index + match[0].length
  }
  if (cursor < text.length) {
    parts.push({ id: id++, type: 'text', text: text.slice(cursor) })
  }
  return parts
}