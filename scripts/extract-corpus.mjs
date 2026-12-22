#!/usr/bin/env node
/**
 * 从 Compendium（https://github.com/Anoryn/compendium）的知识数据中抽取真实 LaTeX 语料，
 * 生成回归夹具 test/fixtures/corpus.json。
 *
 * 用法：
 *   node scripts/extract-corpus.mjs --data <知识 JSON 目录> [--out <输出文件>]
 *   或设置环境变量 COMPENDIUM_DATA_DIR=<知识 JSON 目录>
 *
 * <知识 JSON 目录> 即 Compendium 的 src/pkg-content/data/knowledge。
 * 夹具已提交进仓库，日常开发与测试不需要重新抽取，也不依赖 Compendium 源码。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..')

function readArg(name) {
  const index = process.argv.indexOf(name)
  if (index !== -1 && process.argv[index + 1]) return path.resolve(process.argv[index + 1])
  return null
}

const dataDir = readArg('--data') || (process.env.COMPENDIUM_DATA_DIR ? path.resolve(process.env.COMPENDIUM_DATA_DIR) : null)
const outFile = readArg('--out') || path.join(repoRoot, 'test/fixtures/corpus.json')

if (!dataDir) {
  console.error('缺少知识数据目录。用法：node scripts/extract-corpus.mjs --data <Compendium 的 src/pkg-content/data/knowledge>')
  console.error('或设置环境变量 COMPENDIUM_DATA_DIR。日常测试直接使用已提交的 test/fixtures/corpus.json，无需执行本脚本。')
  process.exit(1)
}

if (!fs.existsSync(dataDir)) {
  console.error(`找不到知识数据目录：${dataDir}`)
  console.error('请通过 --data <目录> 或 COMPENDIUM_DATA_DIR 指定 Compendium 的 src/pkg-content/data/knowledge')
  process.exit(1)
}

function walkJson(dir, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkJson(full, result)
    else if (full.endsWith('.json')) result.push(full)
  }
  return result
}

const files = walkJson(dataDir).sort()
const items = []
for (const file of files) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (Array.isArray(parsed)) items.push(...parsed)
}

/** 与 Compendium 详情页一致：这些字段会被当成「块级公式」或「$...$ 行内混排」渲染 */
const MIXED_FIELDS = ['title', 'description', 'conditions', 'steps', 'scenarios', 'notes', 'tags']

function collectMixedTexts(item) {
  const texts = []
  const push = (value) => {
    if (typeof value === 'string') texts.push(value)
    else if (Array.isArray(value)) value.forEach(push)
  }
  for (const field of MIXED_FIELDS) push(item[field])
  if (item.example) {
    push(item.example.question)
    push(item.example.answer)
    push(item.example.steps)
    push(item.example.note)
  }
  if (item.table) {
    push(item.table.head)
    for (const row of item.table.rows ?? []) push(row)
  }
  return texts
}

const formulas = new Set()
const inlineFormulas = new Set()
const mixedTexts = new Set()
const categories = {}
let formulaOccurrences = 0
let inlineOccurrences = 0

for (const item of items) {
  const category = item.category ?? '未分类'
  categories[category] = (categories[category] ?? 0) + 1
  if (typeof item.formula === 'string' && item.formula.trim()) {
    formulaOccurrences++
    formulas.add(item.formula)
  }
  for (const text of collectMixedTexts(item)) {
    const matches = text.match(/\$[^$]+\$/g)
    if (!matches) continue
    mixedTexts.add(text)
    for (const segment of matches) {
      inlineOccurrences++
      inlineFormulas.add(segment.slice(1, -1))
    }
  }
}

const formulaList = [...formulas]
const inlineList = [...inlineFormulas]

/** 语料里实际出现过的 LaTeX 命令（含 \\、\; 这类控制符号），用于核对支持覆盖面 */
const commands = new Set()
const environments = new Set()
for (const source of [...formulaList, ...inlineList]) {
  // 控制符号也计入：\\（换行）、\, \; \: \!（间距）、\ （显式空格）、\{ \} \| 等转义
  const re = /\\([A-Za-z]+|[\s\S])/g
  let match
  while ((match = re.exec(source))) commands.add(match[1])
  const envRe = /\\begin\{([^}]+)\}/g
  while ((match = envRe.exec(source))) environments.add(match[1])
}

const fixture = {
  name: 'compendium-knowledge-corpus',
  source: 'Compendium 考研知识库（微信小程序）· src/pkg-content/data/knowledge',
  files: files.length,
  itemCount: items.length,
  categories,
  formulaOccurrences,
  formulaCount: formulaList.length,
  inlineOccurrences,
  inlineCount: inlineList.length,
  mixedTextCount: mixedTexts.size,
  commands: [...commands].sort(),
  environments: [...environments].sort(),
  formulas: formulaList,
  inlineFormulas: inlineList,
  mixedTexts: [...mixedTexts],
}

fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(fixture, null, 2) + '\n', 'utf8')

const size = fs.statSync(outFile).size
console.log(`已生成 ${path.relative(repoRoot, outFile)}（${(size / 1024).toFixed(1)} KB）`)
console.log(`  知识文件 ${fixture.files} 个 · 条目 ${fixture.itemCount} 条 · 分类 ${JSON.stringify(categories)}`)
console.log(`  块级公式 ${fixture.formulaOccurrences} 处 / 去重 ${fixture.formulaCount} 条`)
console.log(`  行内公式 ${fixture.inlineOccurrences} 处 / 去重 ${fixture.inlineCount} 条 · 含公式的混排文本 ${fixture.mixedTextCount} 段`)
console.log(`  LaTeX 命令 ${fixture.commands.length} 个 · 环境 ${fixture.environments.join(', ')}`)
console.log(`  命令清单：${fixture.commands.join(' ')}`)