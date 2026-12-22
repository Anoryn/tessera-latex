import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { collectNodes, visibleText, assertUniqueIds } from './helpers.mjs'

const require = createRequire(import.meta.url)
const {
  parseLatexLines,
  measureNodeWidth,
  clearParseCache,
  FORMULA_LINE_WIDTH_EM
} = require('../miniprogram_dist/index.js')

// \quad 分 2 行；后半段 14 个汉字 + 4 个顿号宽 11.8em ≤ 14em 刚好一行，只有 1 个 \quad 时也是 2 行，
// 所以给它前面加一段关系式，构造「\quad 分行 + 宽度自动折行」同时发生的样例。
const LONG_WITH_QUAD = 'a=1, \\quad \\text{有穷性、确定性、可行性、输入、输出}'
const CHINESE_WITH_COMMA = '\\text{有穷性、确定性、可行性、输入、输出}'

test('默认折行宽度为 14em', () => {
  assert.equal(FORMULA_LINE_WIDTH_EM, 14)
})

test('wrapWidth = 0 关闭自动折行，仅在 \\quad 处分行', () => {
  clearParseCache()
  const wrapped = parseLatexLines(LONG_WITH_QUAD)
  const unwrapped = parseLatexLines(LONG_WITH_QUAD, { wrapWidth: 0 })
  assert.equal(wrapped.length, 3, '默认宽度：\\quad 两行 + 中文在顿号处再折一行')
  assert.equal(unwrapped.length, 2, '关闭折行后只剩 \\quad 语义行')
  assert.equal(visibleText(unwrapped[0]), 'a=1')
  assert.equal(visibleText(unwrapped[1]), '有穷性、确定性、可行性、输入、输出')
})

test('自动折行只在标点处断开中文，不拆散汉字', () => {
  clearParseCache()
  const lines = parseLatexLines(CHINESE_WITH_COMMA)
  assert.equal(lines.length, 2)
  assert.equal(visibleText(lines[0]), '有穷性、')
  assert.equal(visibleText(lines[1]), '确定性、可行性、输入、输出')
  for (const line of lines) {
    assert.equal(line.type, 'row')
    assert.ok(line.children.length > 0)
    assert.ok(measureNodeWidth(line) <= FORMULA_LINE_WIDTH_EM + 0.001, `行宽 ${measureNodeWidth(line)} 超出 14em`)
  }
})

test('默认宽度折行后每行宽度都不超过限制', () => {
  clearParseCache()
  const lines = parseLatexLines(LONG_WITH_QUAD)
  for (const line of lines) {
    assert.ok(measureNodeWidth(line) <= FORMULA_LINE_WIDTH_EM + 0.001, `行宽 ${measureNodeWidth(line)} 超出 14em`)
  }
  // 最后一行是从第 3 行折出来的中文片段
  assert.equal(visibleText(lines[2]), '确定性、可行性、输入、输出')
})

test('只在括号外的标点处折行，括号内表达式保持完整', () => {
  clearParseCache()
  // 没有任何可断点：整个表达式作为不可拆分片段保留在一行，由渲染层横向滚动兜底
  const paren = parseLatexLines('(a+b+c+d)+e', { wrapWidth: 3 })
  assert.equal(paren.length, 1)
  assert.equal(visibleText(paren[0]), '(a+b+c+d)+e')

  // 括号外的逗号可以断开
  const commas = parseLatexLines('a_1, a_2, a_3, a_4, a_5', { wrapWidth: 4 })
  assert.equal(commas.length, 2)
  for (const line of commas) {
    assert.ok(measureNodeWidth(line) <= 4 + 0.001, `行宽 ${measureNodeWidth(line)} 超过限制`)
  }
  // 不能把 a_1, 从中间拆开：每行都以完整项结尾
  assert.equal(visibleText(commas[0]), 'a1,a2,')
  assert.equal(visibleText(commas[1]), 'a3,a4,a5')
})

test('中文片段没有标点时保持整行，不会被逐字拆开', () => {
  clearParseCache()
  const lines = parseLatexLines('\\text{逻辑结构清晰} + \\text{推导严密}', { wrapWidth: 3 })
  assert.equal(lines.length, 1)
  assert.equal(visibleText(lines[0]), '逻辑结构清晰+推导严密')
})

test('大型运算符之前是合法断点，且不在行尾留下悬空运算符', () => {
  clearParseCache()
  const lines = parseLatexLines('aaaaaaaa \\sum_{i=1}^{n} x_i', { wrapWidth: 5 })
  assert.equal(lines.length, 2)
  assert.equal(visibleText(lines[0]), 'aaaaaaaa')
  assert.equal(lines[1].children[0].type, 'bigop')
  assert.equal(lines[1].children[0].op, '∑')
  assert.ok(measureNodeWidth(lines[0]) <= 5 + 0.001)
})

test('分数兜底：片段仍超宽时把整个分数挪到下一行', () => {
  clearParseCache()
  const lines = parseLatexLines('aaaa \\frac{1}{2}', { wrapWidth: 3 })
  assert.equal(lines.length, 2)
  assert.equal(visibleText(lines[0]), 'aaaa')
  assert.equal(lines[1].children[0].type, 'frac')
  assert.ok(measureNodeWidth(lines[1]) <= 3 + 0.001)
})

test('嵌套在分组里的 \\quad / \\qquad 不参与顶层分行', () => {
  clearParseCache()
  const nested = parseLatexLines('\\frac{a \\quad b}{c}')
  assert.equal(nested.length, 1)
  const spaces = collectNodes(nested[0]).filter((n) => n.type === 'space' && n.space === '0.6em')
  assert.equal(spaces.length, 1)

  const matrix = parseLatexLines('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} \\quad x=1')
  assert.equal(matrix.length, 2)
})

test('解析缓存：同输入同宽度返回同一引用，不同宽度互不影响', () => {
  clearParseCache()
  const a = parseLatexLines('x^2+y^2')
  const b = parseLatexLines('x^2+y^2')
  assert.strictEqual(a, b)
  assert.strictEqual(parseLatexLines('x^2+y^2', { wrapWidth: 14 }), a)
  const c = parseLatexLines('x^2+y^2', { wrapWidth: 0 })
  assert.notStrictEqual(a, c)

  clearParseCache()
  const fresh = parseLatexLines('x^2+y^2')
  assert.notStrictEqual(fresh, a)
  assert.deepEqual(fresh, a)
})

test('折行结果保留运算符间距，行首行尾不残留空白节点', () => {
  clearParseCache()
  const lines = parseLatexLines('a_1 + a_2 + a_3 + a_4 + a_5 + a_6, \\quad a_7 + a_8 + a_9', { wrapWidth: 4 })
  assert.ok(lines.length >= 2)
  for (const line of lines) {
    assert.notEqual(line.children[0]?.type, 'space')
    assert.notEqual(line.children[line.children.length - 1]?.type, 'space')
  }
})

test('数字拆分后重新编号：多行结果整棵树 id 唯一', () => {
  clearParseCache()
  const lines = parseLatexLines('12+34 \\quad 56 \\times 78', { wrapWidth: 0 })
  assert.equal(lines.length, 2)
  assert.equal(visibleText(lines[0]), '12+34')
  assert.equal(visibleText(lines[1]), '56×78')
  assertUniqueIds(assert, lines, 'parseLatexLines')
  const digitNodes = lines.flatMap((line) => collectNodes(line)).filter((n) => n.type === 'text' && /\d/.test(n.text ?? ''))
  assert.equal(digitNodes.length, 8)
  for (const node of digitNodes) assert.equal(node.sans, true)
})

test('measureNodeWidth：常见节点的宽度估算', () => {
  assert.equal(measureNodeWidth(undefined), 0)
  assert.equal(measureNodeWidth({ type: 'space', space: '0.5em' }), 0.5)
  assert.equal(measureNodeWidth({ type: 'space' }), 0)
  assert.equal(measureNodeWidth({ type: 'text', text: '中' }), 1)
  assert.ok(Math.abs(measureNodeWidth({ type: 'text', text: 'A' }) - 0.7) < 1e-9)
  assert.equal(measureNodeWidth({ type: 'row', children: [{ type: 'text', text: '中' }, { type: 'text', text: 'a' }] }), 1.53)
  clearParseCache()
  const [line] = parseLatexLines('\\frac{1}{2}', { wrapWidth: 0 })
  assert.ok(Math.abs(measureNodeWidth(line) - 1.13) < 1e-9)
})