import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { parseInlineMath, parseLatex } = require('../miniprogram_dist/index.js')

function reconstruct(parts) {
  return parts.map((part) => (part.type === 'text' ? part.text : `$${part.latex}$`)).join('')
}

test('纯文本：只有一个 text 片段', () => {
  const parts = parseInlineMath('一元二次方程的求根公式')
  assert.equal(parts.length, 1)
  assert.equal(parts[0].type, 'text')
  assert.equal(parts[0].text, '一元二次方程的求根公式')
  assert.equal(parts[0].id, 0)
})

test('空输入返回空数组', () => {
  for (const input of ['', null, undefined]) {
    assert.deepEqual(parseInlineMath(input), [])
  }
})

test('中文与 $...$ 行内公式交替出现', () => {
  const source = '当 $a \\ne 0$ 时，求 $x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}$ 的值。'
  const parts = parseInlineMath(source)
  assert.deepEqual(parts.map((p) => p.type), ['text', 'math', 'text', 'math', 'text'])
  assert.deepEqual(parts.map((p) => p.id), [0, 1, 2, 3, 4])
  assert.equal(parts[0].text, '当 ')
  assert.equal(parts[1].latex, 'a \\ne 0')
  assert.equal(parts[1].node.type, 'row')
  assert.equal(parts[2].text, ' 时，求 ')
  assert.equal(parts[3].latex, 'x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}')
  assert.equal(parts[4].text, ' 的值。')
  assert.equal(reconstruct(parts), source)
})

test('公式位于文本开头或结尾', () => {
  const start = parseInlineMath('$x^2$ 的导数')
  assert.deepEqual(start.map((p) => p.type), ['math', 'text'])
  assert.equal(start[0].id, 0)

  const end = parseInlineMath('导数 $2x$')
  assert.deepEqual(end.map((p) => p.type), ['text', 'math'])
  assert.equal(end[1].latex, '2x')
})

test('相邻公式之间没有文字时不产生空 text 片段', () => {
  const parts = parseInlineMath('$a$$b$')
  assert.deepEqual(parts.map((p) => p.type), ['math', 'math'])
  assert.deepEqual(parts.map((p) => p.latex), ['a', 'b'])
  assert.deepEqual(parts.map((p) => p.id), [0, 1])
})

test('未闭合的 $ 原样保留为文本', () => {
  const parts = parseInlineMath('价格 $5 未闭合')
  assert.equal(parts.length, 1)
  assert.equal(parts[0].type, 'text')
  assert.equal(parts[0].text, '价格 $5 未闭合')

  const parts2 = parseInlineMath('$x+1$ 与 $y')
  assert.deepEqual(parts2.map((p) => p.type), ['math', 'text'])
  assert.equal(parts2[1].text, ' 与 $y')
})

test('公式内部内容原样交给 parseLatex', () => {
  const parts = parseInlineMath('面积 $\\int_a^b f(x)\\,\\mathrm{d}x$')
  const math = parts.find((p) => p.type === 'math')
  assert.deepEqual(math.node, parseLatex('\\int_a^b f(x)\\,\\mathrm{d}x'))
})

test('$$...$$ 内的 $ 不会形成嵌套解析（与线上行为一致）', () => {
  // 单美元配对：第一个 $ 与下一个 $ 之间为空，不匹配；随后 $$ 之间的内容也不按展示公式特殊处理
  const parts = parseInlineMath('$$x$$')
  assert.equal(reconstruct(parts), '$$x$$')
})