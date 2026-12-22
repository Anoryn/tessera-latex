import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { walkNodes, visibleText, assertUniqueIds, collectNodes } from './helpers.mjs'

const require = createRequire(import.meta.url)
const { parseLatex, parseLatexLines, parseInlineMath, clearParseCache } = require('../miniprogram_dist/index.js')

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/corpus.json', import.meta.url), 'utf8'))

test('语料夹具：Compendium 49 个知识文件 / 387 条真实内容', () => {
  assert.equal(fixture.files, 49)
  assert.equal(fixture.itemCount, 387)
  assert.deepEqual(fixture.categories, { 数据结构: 102, 前置知识: 31, 数学二: 202, 做题模板: 52 })
  assert.equal(Object.values(fixture.categories).reduce((a, b) => a + b, 0), 387)
  assert.equal(fixture.formulaOccurrences, 340)
  assert.equal(fixture.formulaCount, 340)
  assert.equal(fixture.inlineOccurrences, 1219)
  assert.equal(fixture.inlineCount, 768)
  assert.equal(fixture.mixedTextCount, 673)
  assert.equal(fixture.commands.length, 80)
  assert.deepEqual(fixture.environments, ['cases', 'matrix', 'pmatrix', 'vmatrix'])
})

test('340 条块级公式全部可解析：无异常、无未知命令、无空行', () => {
  clearParseCache()
  let totalLines = 0
  let multiLine = 0
  let unknownCount = 0
  for (const formula of fixture.formulas) {
    const lines = parseLatexLines(formula)
    assert.ok(lines.length >= 1, `公式解析结果为空：${formula}`)
    if (lines.length > 1) multiLine++
    totalLines += lines.length
    assertUniqueIds(assert, lines, formula.slice(0, 32))
    for (const line of lines) {
      assert.equal(line.type, 'row')
      assert.ok(line.children.length > 0, `出现空行：${formula}`)
      walkNodes(line, (node) => {
        if (node.type === 'text' && node.unknown) unknownCount++
      })
    }
  }
  assert.equal(unknownCount, 0, '语料里出现了落到未知命令兜底的节点')
  // 行为快照：默认 14em 折行下共 850 行，其中 269 条公式分成多行
  assert.equal(totalLines, 850)
  assert.equal(multiLine, 269)
})

test('不同 wrapWidth 下全部公式均可解析', () => {
  clearParseCache()
  for (const wrapWidth of [0, 6, 10, 14, 20]) {
    for (const formula of fixture.formulas) {
      const lines = parseLatexLines(formula, { wrapWidth })
      assert.ok(lines.length >= 1, `wrapWidth=${wrapWidth}：${formula}`)
      walkNodes({ type: 'row', children: lines }, (node) => {
        if (node.type === 'text' && node.unknown) {
          assert.fail(`未知命令节点：${formula}`)
        }
      })
    }
  }
})

test('768 条行内公式全部可解析且无未知命令', () => {
  let unknownCount = 0
  for (const latex of fixture.inlineFormulas) {
    const root = parseLatex(latex)
    assert.equal(root.type, 'row')
    // 有些公式只含运算符节点（如单独的 \int），因此按节点数而非 visibleText 判断非空
    assert.ok(collectNodes(root).length > 1, `行内公式解析结果为空：${latex}`)
    walkNodes(root, (node) => {
      if (node.type === 'text' && node.unknown) unknownCount++
    })
  }
  assert.equal(unknownCount, 0)
})

test('673 段真实混排文本：$...$ 拆分后可无损还原原文', () => {
  let mathParts = 0
  let expectedMath = 0
  for (const text of fixture.mixedTexts) {
    const parts = parseInlineMath(text)
    assert.deepEqual(parts.map((p) => p.id), parts.map((_, index) => index))
    const rebuilt = parts.map((p) => (p.type === 'text' ? p.text : `$${p.latex}$`)).join('')
    assert.equal(rebuilt, text, `混排文本还原失败：${text.slice(0, 40)}`)
    const matches = text.match(/\$[^$]+\$/g) ?? []
    expectedMath += matches.length
    for (const part of parts) {
      if (part.type !== 'math') continue
      mathParts++
      assert.equal(part.node.type, 'row')
      walkNodes(part.node, (node) => {
        if (node.type === 'text' && node.unknown) {
          assert.fail(`混排文本里的未知命令：${part.latex}`)
        }
      })
    }
  }
  assert.equal(mathParts, expectedMath)
  assert.ok(mathParts > 1000, `实际拆出的行内公式数量：${mathParts}`)
})

test('解析是纯函数：同一输入重复解析结果一致', () => {
  clearParseCache()
  for (const formula of fixture.formulas.slice(0, 60)) {
    assert.deepEqual(parseLatex(formula), parseLatex(formula))
    assert.deepEqual(parseLatexLines(formula, { wrapWidth: 0 }), parseLatexLines(formula, { wrapWidth: 0 }))
  }
})

test('语料里出现过的命令清单包含已补齐的 bmod / mid / 转义符号', () => {
  for (const cmd of ['bmod', 'mid', '{', '}', '|', ' ', 'left', 'right', 'operatorname', 'begin', 'end']) {
    assert.ok(fixture.commands.includes(cmd), `语料命令清单缺少 ${cmd}`)
  }
})