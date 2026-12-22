import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { collectNodes, visibleText, findNode, assertUniqueIds } from './helpers.mjs'

const require = createRequire(import.meta.url)
const { parseLatex, parseLatexLines, clearParseCache } = require('../miniprogram_dist/index.js')

test('空输入返回空结构', () => {
  for (const input of ['', null, undefined]) {
    assert.deepEqual(parseLatex(input).children, [])
    assert.deepEqual(parseLatexLines(input), [])
  }
})

test('字母斜体，运算符与数字正体', () => {
  const root = parseLatex('x+1')
  const nodes = root.children
  const x = nodes.find((n) => n.text === 'x')
  const plus = nodes.find((n) => n.text === '+')
  const one = nodes.find((n) => n.text === '1')
  assert.equal(x.italic, true)
  assert.equal(x.roman, false)
  assert.equal(plus.roman, true)
  assert.equal(plus.italic, false)
  assert.equal(one.roman, true)
  // + 是二元运算符：两侧各补 0.16em
  assert.equal(nodes.filter((n) => n.type === 'space' && n.space === '0.16em').length, 2)
})

test('parseLatexLines 把数字段标记为 sans（无衬线正体）', () => {
  clearParseCache()
  const [line] = parseLatexLines('x+12', { wrapWidth: 0 })
  const digits = line.children.filter((n) => n.type === 'text' && /\d/.test(n.text))
  assert.deepEqual(digits.map((n) => n.text), ['1', '2'])
  for (const digit of digits) assert.equal(digit.sans, true)
  assert.equal(visibleText(line), 'x+12')
})

test('希腊字母与函数名', () => {
  const root = parseLatex('\\alpha + \\sin x')
  const alpha = findNode(root, (n) => n.text === 'α')
  assert.equal(alpha.italic, true)
  const sin = findNode(root, (n) => n.text === 'sin')
  assert.equal(sin.roman, true)
  assert.equal(sin.italic, false)
  // 函数名与后面的变量之间补 0.14em，避免显示成 "sinx"
  const sinIndex = root.children.findIndex((n) => n.text === 'sin')
  const gap = root.children[sinIndex + 1]
  assert.equal(gap.type, 'space')
  assert.equal(gap.space, '0.14em')
  assert.equal(root.children[sinIndex + 2].text, 'x')
})

test('分数：\\frac / \\dfrac / \\tfrac / \\cfrac', () => {
  for (const cmd of ['frac', 'dfrac', 'tfrac', 'cfrac']) {
    const root = parseLatex(`\\${cmd}{a}{b}`)
    const frac = root.children[0]
    assert.equal(frac.type, 'frac')
    assert.equal(visibleText(frac.numerator), 'a')
    assert.equal(visibleText(frac.denominator), 'b')
  }
  const nested = parseLatex('\\frac{\\frac{1}{2}}{x}')
  assert.equal(nested.children[0].numerator.children[0].type, 'frac')
})

test('上下标：顺序无关，可同时存在', () => {
  for (const src of ['x_i^2', 'x^2_i', 'x^{2}_{i}']) {
    const script = parseLatex(src).children[0]
    assert.equal(script.type, 'script')
    assert.equal(script.base.text, 'x')
    assert.equal(visibleText(script.sup), '2')
    assert.equal(visibleText(script.sub), 'i')
  }
  // 上标里的表达式本身也是完整 row（含运算符间距）
  const sup = parseLatex('x^{n+1}').children[0].sup
  assert.equal(sup.type, 'row')
  assert.equal(visibleText(sup), 'n+1')
  // 上标开头的负号按一元处理，不加间距
  const negative = parseLatex('e^{-x}').children[0].sup
  assert.deepEqual(negative.children.map((n) => n.type), ['text', 'text'])
})

test('根号：含可选的 n 次根', () => {
  const cube = parseLatex('\\sqrt[3]{x}').children[0]
  assert.equal(cube.type, 'root')
  assert.equal(visibleText(cube.index), '3')
  assert.equal(visibleText(cube.radicand), 'x')

  const square = parseLatex('\\sqrt{x^2+y^2}').children[0]
  assert.equal(square.type, 'root')
  assert.equal(square.index, undefined)
  // visibleText 只拼接文本节点，上标 2 直接跟在 x/y 后面
  assert.equal(visibleText(square.radicand), 'x2+y2')
  const sup = findNode(square.radicand, (n) => n.type === 'script' && n.base.text === 'x').sup
  assert.equal(visibleText(sup), '2')
})

test('大型运算符：求和/极限堆叠，积分上下限在右侧', () => {
  const sum = parseLatex('\\sum_{i=1}^{n} a_i').children[0]
  assert.equal(sum.type, 'bigop')
  assert.equal(sum.op, '∑')
  assert.equal(sum.limitPosition, 'stack')
  assert.equal(sum.large, true)
  assert.equal(visibleText(sum.sub), 'i=1')
  assert.equal(visibleText(sum.sup), 'n')

  const integral = parseLatex('\\int_0^1 f(x)\\,\\mathrm{d}x').children[0]
  assert.equal(integral.op, '∫')
  assert.equal(integral.limitPosition, 'right')
  assert.equal(integral.large, true)
  assert.equal(visibleText(integral.sub), '0')
  assert.equal(visibleText(integral.sup), '1')

  // 积分族（\iint、\iiint、\oint）与 \int 一致：上下限在右侧
  for (const cmd of ['iint', 'iiint', 'oint']) {
    const node = parseLatex(`\\${cmd}_D f`).children[0]
    assert.equal(node.type, 'bigop')
    assert.equal(node.limitPosition, 'right', cmd)
    assert.equal(node.large, true, cmd)
    assert.equal(visibleText(node.sub), 'D', cmd)
  }

  const lim = parseLatex('\\lim_{x \\to 0} \\frac{\\sin x}{x}').children[0]
  assert.equal(lim.op, 'lim')
  assert.equal(lim.limitPosition, 'stack')
  assert.equal(lim.large, false)
  assert.equal(visibleText(lim.sub), 'x→0')

  const bigoplus = parseLatex('\\bigoplus_{i=1}^{n} V_i').children[0]
  assert.equal(bigoplus.op, '⊕')
  assert.equal(bigoplus.large, true)
})

test('矩阵与 cases 环境', () => {
  const cases = {
    matrix: ['', ''],
    pmatrix: ['(', ')'],
    bmatrix: ['[', ']'],
    Bmatrix: ['{', '}'],
    vmatrix: ['|', '|'],
    Vmatrix: ['‖', '‖'],
    cases: ['{', '']
  }
  for (const [env, delimiters] of Object.entries(cases)) {
    const source = `\\begin{${env}} a & b \\\\ c & d \\end{${env}}`
    const matrix = parseLatex(source).children[0]
    assert.equal(matrix.type, 'matrix', env)
    assert.deepEqual(matrix.delimiters, delimiters, env)
    assert.equal(matrix.rows.length, 2, env)
    assert.equal(matrix.rows[0].cells.length, 2, env)
    assert.equal(visibleText(matrix.rows[0].cells[0]), 'a', env)
    assert.equal(visibleText(matrix.rows[0].cells[1]), 'b', env)
    assert.equal(visibleText(matrix.rows[1].cells[0]), 'c', env)
    assert.equal(visibleText(matrix.rows[1].cells[1]), 'd', env)
    assert.equal(typeof matrix.rows[0].id, 'number', `${env} 行缺少渲染 key`)
  }
  // 未知环境不崩溃，按无定界符矩阵处理
  const unknown = parseLatex('\\begin{foo} a \\end{foo}').children[0]
  assert.equal(unknown.type, 'matrix')
  assert.deepEqual(unknown.delimiters, ['', ''])
})

test('重音与上划线', () => {
  for (const [cmd, accent] of [['overline', 'overline'], ['bar', 'bar'], ['hat', 'hat'], ['widehat', 'hat'], ['vec', 'vec'], ['tilde', 'tilde'], ['widetilde', 'tilde']]) {
    const node = parseLatex(`\\${cmd}{x}`).children[0]
    assert.equal(node.type, 'accent', cmd)
    assert.equal(node.accent, accent, cmd)
    assert.equal(visibleText(node.child), 'x', cmd)
  }
})

test('\\text / \\mathrm / \\operatorname / \\mathbf / \\mathbb / \\mathsf 正体化', () => {
  for (const cmd of ['text', 'textrm', 'mathrm', 'operatorname', 'mathbf', 'mathbb', 'mathsf']) {
    const node = parseLatex(`\\${cmd}{ab}`).children[0]
    assert.equal(node.type, 'row', cmd)
    const letters = collectNodes(node).filter((n) => n.type === 'text')
    assert.deepEqual(letters.map((n) => n.text), ['a', 'b'], cmd)
    for (const letter of letters) {
      assert.equal(letter.roman, true, cmd)
      assert.equal(letter.italic, false, cmd)
    }
  }
  const chinese = parseLatex('\\text{当 } \\Delta \\ge 0')
  const dang = findNode(chinese, (n) => n.text === '当')
  assert.equal(dang.roman, true)
  assert.equal(dang.italic, false)
})

test('运算符自动间距：关系符 / 二元 / 一元负号', () => {
  const rel = parseLatex('a=b').children
  assert.deepEqual(rel.map((n) => n.type === 'text' ? n.text : n.space), ['a', '0.22em', '=', '0.22em', 'b'])

  const binary = parseLatex('a-b').children
  assert.deepEqual(binary.map((n) => n.type === 'text' ? n.text : n.space), ['a', '0.16em', '-', '0.16em', 'b'])

  for (const src of ['-b', '(-b)', 'a+-b']) {
    const minusIndex = parseLatex(src).children.findIndex((n) => n.text === '-')
    const prev = parseLatex(src).children[minusIndex - 1]
    assert.notEqual(prev?.type, 'space', `${src} 中的负号不应有前置间距`)
  }
})

test('\\bmod 与 \\mid 补齐间距，不再落到未知命令兜底', () => {
  const mod = parseLatex('a \\bmod p').children
  assert.deepEqual(mod.map((n) => n.type === 'text' ? n.text : n.space), ['a', '0.16em', 'mod', '0.16em', 'p'])
  const modNode = mod.find((n) => n.text === 'mod')
  assert.equal(modNode.roman, true)

  const mid = parseLatex('a \\mid b').children
  assert.deepEqual(mid.map((n) => n.type === 'text' ? n.text : n.space), ['a', '0.22em', '|', '0.22em', 'b'])
  assert.equal(mid.find((n) => n.text === '|').roman, true)

  const set = parseLatex('\\{x \\mid x>0\\}')
  assert.equal(visibleText(set), '{x|x>0}')
  for (const node of collectNodes(set)) {
    if (node.type === 'text') assert.notEqual(node.unknown, true)
  }
})

test('转义符号：\\{ \\} \\| \\ 与定界符映射', () => {
  assert.equal(visibleText(parseLatex('\\{a\\}')), '{a}')
  assert.equal(findNode(parseLatex('\\|'), (n) => n.type === 'text').text, '‖')
  const space = parseLatex('a\\ b').children.find((n) => n.type === 'space')
  assert.equal(space.space, '0.25em')

  assert.equal(findNode(parseLatex('\\langle x \\rangle'), (n) => n.text === '⟨').roman, true)
  const evalBar = parseLatex('\\left. x \\right|_a^b')
  assert.equal(evalBar.children[0].text, '')
  const evalBarScript = evalBar.children.find((n) => n.type === 'script')
  assert.equal(evalBarScript.base.text, '|')
  assert.equal(visibleText(evalBarScript.sub), 'a')
  assert.equal(visibleText(evalBarScript.sup), 'b')

  const leftBrace = parseLatex('\\left\\{ x \\right\\}').children[0]
  assert.equal(leftBrace.text, '{')
})

test('未知命令保留名称并打上 unknown 标记，不抛异常', () => {
  const root = parseLatex('\\foo x')
  const foo = root.children[0]
  assert.equal(foo.type, 'text')
  assert.equal(foo.text, 'foo')
  assert.equal(foo.unknown, true)
  assert.equal(root.children[1].text, 'x')
})

test('容错：超深嵌套、未闭合花括号、末尾反斜杠', () => {
  const deep = parseLatex('\\frac{'.repeat(120) + '1' + '}'.repeat(120))
  assert.equal(deep.type, 'row')

  const braces = parseLatex('{'.repeat(300) + 'x' + '}'.repeat(300))
  assert.equal(braces.type, 'row')

  for (const src of ['\\frac{1}{2', 'x\\', '^', '_', '}', '{', '\\begin{pmatrix} a & b', 'a^']) {
    const root = parseLatex(src)
    assert.equal(root.type, 'row', src)
  }
})

test('渲染 id：整棵树唯一且覆盖所有节点类型', () => {
  const root = parseLatex('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} + \\frac{x^2}{\\sqrt[3]{y}} + \\overline{z} + \\sum_{i=1}^{n} i + \\text{中}')
  const nodes = collectNodes(root)
  assert.ok(nodes.length > 30)
  assertUniqueIds(assert, [root], 'parseLatex')
})

test('parseLatexLines：\\quad / \\qquad 分行并去掉行尾分隔逗号', () => {
  clearParseCache()
  for (const sep of ['\\quad', '\\qquad']) {
    const lines = parseLatexLines(`a=1, ${sep} b=2`)
    assert.equal(lines.length, 2, sep)
    assert.equal(visibleText(lines[0]), 'a=1')
    assert.equal(visibleText(lines[1]), 'b=2')
    assertUniqueIds(assert, lines, sep)
  }
  // 嵌套在分组里的 \quad 不参与顶层分行
  const nested = parseLatexLines('\\frac{a \\quad b}{c}')
  assert.equal(nested.length, 1)
  assert.equal(findNode(nested[0], (n) => n.type === 'space' && n.space === '0.6em') !== undefined, true)
})

test('空白与换行在数学模式下被忽略', () => {
  assert.deepEqual(parseLatex('a  b\n\t+c'), parseLatex('ab+c'))
})