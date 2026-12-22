/**
 * LaTeX 子集 → 节点树。
 *
 * 目标是微信小程序移动端公式展示：把常用数学表达式解析成结构化节点，
 * 由原生组件（formula-node）用 view / text 渲染，不依赖 CDN、DOM、图片服务或付费组件。
 *
 * 支持：分数、上下标、根号、积分/求和/极限、矩阵、希腊字母、常用运算符、
 * 文本/罗马体、括号与间距。
 */
import type { FormulaNode } from './types'
import {
  BIGOP_COMMANDS,
  BINARIES,
  CLOSERS,
  DELIMITER_MAP,
  ENV_DELIMITERS,
  FUNCTION_NAMES,
  INTEGRAL_COMMANDS,
  LARGE_OPS,
  OPENERS,
  RELATIONS,
  ROMAN_COMMANDS,
  SYMBOL_MAP
} from './symbols'
import { tokenize, type Token } from './tokenizer'
import { assignIds } from './ids'

function isRelationNode(node: FormulaNode | undefined): boolean {
  return !!node && node.type === 'text' &&
    (RELATIONS.has(node.text ?? '') || node.spacing === 'relation')
}

function isBinaryNode(node: FormulaNode | undefined): boolean {
  return !!node && node.type === 'text' &&
    (BINARIES.has(node.text ?? '') || node.spacing === 'binary')
}

/**
 * 给运算符补间距。规则：
 * - 关系符两侧 0.22em，二元运算符两侧 0.16em
 * - 处于行首、左括号后、另一个运算符后的 "-" 视为负号，不补间距
 * - 紧邻括号时只补外侧，避免 "( 1 + 2 )" 这种难看效果
 * - \bmod、\mid 这类以文本形式输出的命令通过 node.spacing 参与同一套规则
 */
function withOperatorSpacing(children: FormulaNode[]): FormulaNode[] {
  const out: FormulaNode[] = []
  children.forEach((node, index) => {
    const text = node.type === 'text' ? node.text ?? '' : ''
    const isRelation = isRelationNode(node)
    const isBinary = isBinaryNode(node)
    if (!isRelation && !isBinary) {
      out.push(node)
      return
    }
    const prev = out[out.length - 1]
    const next = children[index + 1]
    const prevText = prev && prev.type === 'text' ? prev.text ?? '' : ''
    const nextText = next && next.type === 'text' ? next.text ?? '' : ''
    const prevIsBoundary =
      !prev ||
      prev.type === 'space' ||
      OPENERS.has(prevText) ||
      isRelationNode(prev) ||
      isBinaryNode(prev)
    const nextIsBoundary =
      !next ||
      next.type === 'space' ||
      CLOSERS.has(nextText) ||
      isRelationNode(next) ||
      isBinaryNode(next)
    const unary = (isBinary && text !== '+') && prevIsBoundary
    if (unary) {
      out.push(node)
      return
    }
    const gap = isRelation ? '0.22em' : '0.16em'
    if (!prevIsBoundary) out.push({ type: 'space', space: gap })
    out.push(node)
    if (!nextIsBoundary) out.push({ type: 'space', space: gap })
  })
  return out
}

/** 函数名后面要跟一点空隙，避免 \ln a 显示成 "lna" */
function withFunctionSpacing(children: FormulaNode[]): FormulaNode[] {
  const out: FormulaNode[] = []
  children.forEach((node, index) => {
    out.push(node)
    if (node.type !== 'text' || !node.roman) return
    if (!FUNCTION_NAMES.has(node.text ?? '')) return
    const next = children[index + 1]
    if (!next) return
    const nextText = next.type === 'text' ? next.text ?? '' : ''
    const needsGap =
      next.type === 'frac' ||
      next.type === 'root' ||
      next.type === 'script' ||
      (next.type === 'text' && /[A-Za-zα-ωΑ-Ω]/.test(nextText))
    if (needsGap) out.push({ type: 'space', space: '0.14em' })
  })
  return out
}

function romanize(node: FormulaNode): FormulaNode {
  const result: FormulaNode = { ...node, italic: false, roman: true }
  if (node.children) result.children = node.children.map(romanize)
  if (node.base) result.base = romanize(node.base)
  if (node.sup) result.sup = romanize(node.sup)
  if (node.sub) result.sub = romanize(node.sub)
  if (node.numerator) result.numerator = romanize(node.numerator)
  if (node.denominator) result.denominator = romanize(node.denominator)
  if (node.radicand) result.radicand = romanize(node.radicand)
  if (node.index) result.index = romanize(node.index)
  if (node.child) result.child = romanize(node.child)
  if (node.rows) {
    result.rows = node.rows.map((row) => ({ ...row, cells: row.cells.map(romanize) }))
  }
  return result
}

/** 最大嵌套深度：防止异常数据（如深层花括号）耗尽调用栈 */
const MAX_DEPTH = 64

class LatexParser {
  private tokens: Token[]
  private pos = 0
  /** 当前花括号嵌套深度，由 parseGroup 维护，超限时跳过该组 */
  private depth = 0

  constructor(input: string) {
    this.tokens = tokenize(input)
  }

  parse(): FormulaNode {
    return this.parseRow()
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos]
  }

  private next(): Token | undefined {
    return this.tokens[this.pos++]
  }

  private parseRow(): FormulaNode {
    const children: FormulaNode[] = []
    while (this.pos < this.tokens.length) {
      const token = this.peek()!
      if (token.kind === 'special' && (token.value === '}' || token.value === '&')) break
      if (token.kind === 'cmd' && (token.value === 'rowsep' || token.value === 'end')) break
      const atom = this.parseAtom()
      children.push(this.parseScripts(atom))
    }
    return { type: 'row', children: withFunctionSpacing(withOperatorSpacing(children)) }
  }

  private parseGroup(): FormulaNode {
    const token = this.next()
    if (!token || token.kind !== 'special' || token.value !== '{') {
      if (token) this.pos -= 1
      return this.parseAtom()
    }
    if (this.depth >= MAX_DEPTH) {
      // 超深嵌套：跳过整组内容，避免递归耗尽调用栈
      let level = 1
      while (this.pos < this.tokens.length && level > 0) {
        const t = this.next()!
        if (t.kind === 'special' && t.value === '{') level++
        else if (t.kind === 'special' && t.value === '}') level--
      }
      return { type: 'row', children: [] }
    }
    this.depth++
    const node = this.parseRow()
    this.depth--
    if (this.peek()?.kind === 'special' && this.peek()?.value === '}') this.next()
    return node
  }

  /** 解析紧跟在原子后面的 ^ 和 _，顺序无关 */
  private parseScripts(base: FormulaNode): FormulaNode {
    const scripts = this.consumeScripts()
    if (!scripts.sup && !scripts.sub) return base
    return { type: 'script', base, sup: scripts.sup, sub: scripts.sub }
  }

  private consumeScripts(): { sup?: FormulaNode; sub?: FormulaNode } {
    let sup: FormulaNode | undefined
    let sub: FormulaNode | undefined
    while (this.peek() && (this.peek()!.value === '^' || this.peek()!.value === '_')) {
      const token = this.next()!
      let target: FormulaNode
      if (this.peek()?.kind === 'special' && this.peek()?.value === '{') {
        target = this.parseGroup()
      } else {
        target = this.parseAtom()
      }
      if (token.value === '^') sup = target
      else sub = target
    }
    return { sup, sub }
  }

  private parseAtom(): FormulaNode {
    const token = this.next()
    if (!token) return { type: 'text', text: '', roman: true }
    if (token.kind === 'cmd') return this.parseCommand(token.value)
    if (token.kind === 'special') {
      if (token.value === '{') {
        this.pos -= 1
        return this.parseGroup()
      }
      // 落单的 } _ ^ &：按字符原样保留，避免吞掉内容
      return { type: 'text', text: token.value, roman: true, italic: false }
    }
    if (/[A-Za-z]/.test(token.value)) {
      return { type: 'text', text: token.value, italic: true, roman: false }
    }
    return { type: 'text', text: token.value, roman: true, italic: false }
  }

  private readEnvName(): string {
    const token = this.next()
    if (token?.kind === 'special' && token.value === '{') {
      let name = ''
      while (this.peek() && !(this.peek()!.kind === 'special' && this.peek()!.value === '}')) {
        name += this.next()!.value
      }
      if (this.peek()?.value === '}') this.next()
      return name
    }
    return token?.value ?? ''
  }

  private parseMatrix(): FormulaNode {
    const env = this.readEnvName()
    const rawRows: FormulaNode[][] = []
    let currentRow: FormulaNode[] = [this.parseRow()]

    while (this.pos < this.tokens.length) {
      const token = this.peek()!
      if (token.kind === 'cmd' && token.value === 'end') {
        this.next()
        this.readEnvName()
        break
      }
      if (token.kind === 'cmd' && token.value === 'rowsep') {
        this.next()
        rawRows.push(currentRow)
        currentRow = [this.parseRow()]
        continue
      }
      if (token.kind === 'special' && token.value === '&') {
        this.next()
        currentRow.push(this.parseRow())
        continue
      }
      break
    }
    rawRows.push(currentRow)
    return {
      type: 'matrix',
      rows: rawRows.map((cells) => ({ cells })),
      delimiters: ENV_DELIMITERS[env] ?? ['', '']
    }
  }

  private parseCommand(cmd: string): FormulaNode {
    switch (cmd) {
      case 'frac':
      case 'dfrac':
      case 'tfrac':
      case 'cfrac': {
        const numerator = this.parseGroup()
        const denominator = this.parseGroup()
        return { type: 'frac', numerator, denominator }
      }
      case 'sqrt': {
        let index: FormulaNode | undefined
        if (this.peek()?.value === '[') {
          this.next()
          const parts: FormulaNode[] = []
          while (this.peek() && this.peek()!.value !== ']') {
            parts.push(this.parseScripts(this.parseAtom()))
          }
          if (this.peek()?.value === ']') this.next()
          index = { type: 'row', children: parts }
        }
        const radicand = this.parseGroup()
        return { type: 'root', index, radicand }
      }
      case 'begin':
        return this.parseMatrix()
      case 'left':
      case 'right': {
        const token = this.next()
        const raw = token?.value ?? ''
        const text = token?.kind === 'cmd' && raw === '|' ? '‖' : (DELIMITER_MAP[raw] ?? raw)
        return { type: 'text', text, roman: true, italic: false }
      }
      case 'text':
      case 'textrm':
      case 'mathrm':
      case 'operatorname':
      case 'mathbf':
      case 'mathbb':
      case 'mathsf':
        return romanize(this.parseGroup())
      case 'overline':
      case 'bar':
      case 'hat':
      case 'widehat':
      case 'vec':
      case 'tilde':
      case 'widetilde': {
        const child = this.parseGroup()
        const accent = cmd === 'widehat' ? 'hat' : cmd === 'widetilde' ? 'tilde' : cmd
        return { type: 'accent', accent, child }
      }
      case 'quad':
        return { type: 'space', space: '0.6em' }
      case 'qquad':
        return { type: 'space', space: '1.2em' }
      case ',':
        return { type: 'space', space: '0.18em' }
      case ';':
        return { type: 'space', space: '0.28em' }
      case ':':
        return { type: 'space', space: '0.22em' }
      case '!':
        return { type: 'space', space: '-0.12em' }
      case ' ': {
        // LaTeX 里的 "\ " 显式空格
        return { type: 'space', space: '0.25em' }
      }
      case '{':
      case '}':
      case '_':
      case '&':
        return { type: 'text', text: cmd, roman: true, italic: false }
      case '|':
        return { type: 'text', text: '‖', roman: true, italic: false }
      case 'bmod':
        // 二元运算符 mod：交给排版层补两侧间距
        return { type: 'text', text: 'mod', roman: true, italic: false, spacing: 'binary' }
      case 'mid':
        // 条件竖线：属于关系符，两侧补 0.22em
        return { type: 'text', text: '|', roman: true, italic: false, spacing: 'relation' }
      case 'rowsep':
        return { type: 'text', text: '', roman: true }
      case 'end':
        return { type: 'text', text: '', roman: true }
      default:
        break
    }

    if (BIGOP_COMMANDS.has(cmd)) {
      const scripts = this.consumeScripts()
      const op = SYMBOL_MAP[cmd] ?? cmd
      return {
        type: 'bigop',
        op,
        sup: scripts.sup,
        sub: scripts.sub,
        limitPosition: INTEGRAL_COMMANDS.has(cmd) ? 'right' : 'stack',
        large: LARGE_OPS.has(op)
      }
    }

    if (SYMBOL_MAP[cmd] !== undefined) {
      return {
        type: 'text',
        text: SYMBOL_MAP[cmd],
        roman: ROMAN_COMMANDS.has(cmd),
        italic: !ROMAN_COMMANDS.has(cmd)
      }
    }

    // 未知命令：保留名称，避免整条公式解析失败；unknown 标记便于诊断与回归测试
    return { type: 'text', text: cmd, italic: true, roman: false, unknown: true }
  }
}

/**
 * 把 LaTeX 源码解析成可渲染节点树。
 * 空输入返回空 row；所有返回节点都带渲染用 id。
 */
export function parseLatex(input: string | null | undefined): FormulaNode {
  if (!input) return { type: 'row', children: [], id: 1 }
  const root = new LatexParser(input).parse()
  assignIds(root)
  return root
}