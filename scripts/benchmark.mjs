#!/usr/bin/env node
/**
 * 基准测试：在真实语料（387 条内容的 340 条块级公式 + 768 条行内公式 + 673 段混排文本）上
 * 统计解析/排版耗时与节点规模。纯 Node 环境测量，仅用于横向对比与回归感知，
 * 不代表手机端实际渲染帧率。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..')
const require = createRequire(import.meta.url)
const { parseLatexLines, parseLatex, parseInlineMath, clearParseCache } = require('../miniprogram_dist/index.js')

const fixture = JSON.parse(fs.readFileSync(path.join(repoRoot, 'test/fixtures/corpus.json'), 'utf8'))
const ROUNDS = 7

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

function time(fn) {
  const start = process.hrtime.bigint()
  fn()
  return Number(process.hrtime.bigint() - start) / 1e6
}

function countNodes(node) {
  if (!node || typeof node !== 'object') return 0
  let count = 1
  if (Array.isArray(node.children)) for (const child of node.children) count += countNodes(child)
  for (const key of ['numerator', 'denominator', 'base', 'sup', 'sub', 'radicand', 'index', 'child']) {
    if (node[key]) count += countNodes(node[key])
  }
  if (Array.isArray(node.rows)) for (const row of node.rows) for (const cell of row.cells) count += countNodes(cell)
  return count
}

const lineRuns = []
const inlineRuns = []
const mixedRuns = []
let nodeCount = 0
let lineCount = 0

// 先单独统计一次节点规模（不参与计时）
clearParseCache()
for (const formula of fixture.formulas) {
  const lines = parseLatexLines(formula)
  lineCount += lines.length
  for (const line of lines) nodeCount += countNodes(line)
}

for (let round = 0; round < ROUNDS; round++) {
  lineRuns.push(time(() => {
    clearParseCache()
    for (const formula of fixture.formulas) parseLatexLines(formula)
  }))
  inlineRuns.push(time(() => {
    for (const latex of fixture.inlineFormulas) parseLatex(latex)
  }))
  mixedRuns.push(time(() => {
    for (const text of fixture.mixedTexts) parseInlineMath(text)
  }))
}

const linesBest = Math.min(...lineRuns)
const linesMedian = median(lineRuns)
const inlineMedian = median(inlineRuns)
const mixedMedian = median(mixedRuns)

console.log('Tessera 基准测试（Node ' + process.version + '，纯 JS 解析/排版，桌面 CPU）')
console.log('-'.repeat(76))
console.log(`块级公式  ${String(fixture.formulas.length).padStart(4)} 条 → ${String(lineCount).padStart(4)} 行 / ${nodeCount} 个节点`)
console.log(`          最快 ${linesBest.toFixed(2)} ms · 中位 ${linesMedian.toFixed(2)} ms · 单条 ${(linesMedian * 1000 / fixture.formulas.length).toFixed(1)} µs`)
console.log(`行内公式  ${String(fixture.inlineCount).padStart(4)} 条（去重）`)
console.log(`          中位 ${inlineMedian.toFixed(2)} ms · 单条 ${(inlineMedian * 1000 / fixture.inlineCount).toFixed(1)} µs`)
console.log(`混排文本  ${String(fixture.mixedTexts.length).padStart(4)} 段（含 ${fixture.inlineOccurrences} 处行内公式）`)
console.log(`          中位 ${mixedMedian.toFixed(2)} ms · 单段 ${(mixedMedian * 1000 / fixture.mixedTexts.length).toFixed(1)} µs`)
console.log('-'.repeat(76))
console.log('说明：块级公式每轮先清空解析缓存；行内/混排不做缓存（与线上每次解析一致）。')