import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { walkNodes } from './helpers.mjs'

const require = createRequire(import.meta.url)
const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const distDir = path.join(repoRoot, 'miniprogram_dist')
const exampleDir = path.join(repoRoot, 'example')
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'))
const { parseLatexLines, parseInlineMath } = require('../miniprogram_dist/index.js')

function listFiles(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) listFiles(full, base, out)
    else out.push(path.relative(base, full).split(path.sep).join('/'))
  }
  return out.sort()
}

function hash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

/** WXML 标签配对检查（足够覆盖本项目模板：无 > 出现在属性表达式里） */
function assertBalancedWxml(assert, source, label) {
  const text = source.replace(/<!--[\s\S]*?-->/g, '')
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g
  const stack = []
  let match
  while ((match = tagRe.exec(text))) {
    const [, closing, name, rest] = match
    if (closing) {
      const open = stack.pop()
      assert.equal(open, name, `${label}：</${name}> 与 <${open}> 不匹配`)
    } else if (!/\/\s*$/.test(rest)) {
      stack.push(name)
    }
  }
  assert.deepEqual(stack, [], `${label}：存在未闭合标签 ${stack.join(', ')}`)
}

test('package.json：npm 包元数据与微信 miniprogram 字段', () => {
  assert.equal(pkg.name, 'tessera-latex')
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.author.name, 'Anoryn')
  assert.equal(pkg.author.url, 'https://github.com/Anoryn')
  assert.equal(pkg.publishConfig.registry, 'https://registry.npmjs.org/')
  assert.equal(pkg.miniprogram, 'miniprogram_dist')
  assert.equal(pkg.main, 'miniprogram_dist/index.js')
  assert.equal(pkg.types, 'miniprogram_dist/index.d.ts')
  assert.ok(fs.existsSync(path.join(repoRoot, pkg.main)))
  assert.ok(fs.existsSync(path.join(repoRoot, pkg.types)))
  for (const entry of pkg.files) {
    assert.ok(fs.existsSync(path.join(repoRoot, entry)), `files 中的 ${entry} 不存在`)
  }
  for (const file of ['README.md', 'LICENSE', 'CHANGELOG.md', 'CONTRIBUTING.md']) {
    assert.ok(fs.existsSync(path.join(repoRoot, file)), `缺少 ${file}`)
  }
  assert.ok(!('dependencies' in pkg), '运行时不应有任何 dependencies')
})

test('miniprogram_dist：结构完整、tsc 与组件文件齐全', () => {
  const files = listFiles(distDir)
  for (const name of ['formula-view', 'formula-node', 'inline-math-text']) {
    for (const ext of ['js', 'json', 'wxml', 'wxss']) {
      assert.ok(files.includes(`components/${name}/index.${ext}`), `缺少 components/${name}/index.${ext}`)
    }
  }
  for (const file of ['index.js', 'index.d.ts', 'shared/css.js', 'shared/css.d.ts', 'parser/parser.d.ts', 'parser/layout.js']) {
    assert.ok(files.includes(file), `缺少 ${file}`)
  }
  for (const file of files) {
    assert.ok(/(\.js|\.d\.ts|\.json|\.wxml|\.wxss)$/.test(file), `dist 中混入了非产物文件：${file}`)
  }
})

test('miniprogram_dist：不依赖 DOM / Node 内置模块，require 全部为相对路径', () => {
  const jsFiles = listFiles(distDir).filter((file) => file.endsWith('.js'))
  for (const rel of jsFiles) {
    const source = fs.readFileSync(path.join(distDir, rel), 'utf8')
    for (const match of source.matchAll(/require\((['"])([^'"]+)\1\)/g)) {
      assert.ok(match[2].startsWith('.'), `${rel} 引入了非相对模块：${match[2]}`)
    }
    const browserGlobal = source.match(/\b(window|document|navigator|localStorage|XMLHttpRequest|fetch)\s*[.[(]/)
    assert.equal(browserGlobal, null, `${rel} 引用了浏览器 / Node 专属全局对象：${browserGlobal?.[0]}`)
  }
})

test('WXML 模板：标签配对、覆盖全部 9 种节点类型', () => {
  for (const name of ['formula-view', 'formula-node', 'inline-math-text']) {
    const wxml = fs.readFileSync(path.join(distDir, 'components', name, 'index.wxml'), 'utf8')
    assertBalancedWxml(assert, wxml, `components/${name}/index.wxml`)
  }
  const nodeWxml = fs.readFileSync(path.join(distDir, 'components/formula-node/index.wxml'), 'utf8')
  const covered = new Set([...nodeWxml.matchAll(/node\.type === '(\w+)'/g)].map((m) => m[1]))
  assert.deepEqual([...covered].sort(), ['accent', 'bigop', 'frac', 'matrix', 'root', 'row', 'script', 'space', 'text'])
  // 递归标签与 json 里的 usingComponents 名称一致
  assert.ok(nodeWxml.includes('<formula-node'))
  const viewWxml = fs.readFileSync(path.join(distDir, 'components/formula-view/index.wxml'), 'utf8')
  assert.ok(viewWxml.includes('wx:for="{{lines}}"'))
  assert.ok(viewWxml.includes('wx:key="id"'))
  const inlineWxml = fs.readFileSync(path.join(distDir, 'components/inline-math-text/index.wxml'), 'utf8')
  assert.ok(inlineWxml.includes('wx:for="{{parts}}"'))
  assert.ok(inlineWxml.includes("part.type === 'math'"))
})

test('WXSS：每个组件都有 :host 继承规则，无 uni-app 的 :deep 残留', () => {
  for (const name of ['formula-view', 'formula-node', 'inline-math-text']) {
    const wxss = fs.readFileSync(path.join(distDir, 'components', name, 'index.wxss'), 'utf8')
    assert.ok(wxss.includes(':host'), `${name} 缺少 :host`)
    assert.ok(!wxss.includes(':deep'), `${name} 残留 :deep`)
    assert.ok(!wxss.includes('data-v-'), `${name} 残留 scoped hash`)
  }
  const nodeWxss = fs.readFileSync(path.join(distDir, 'components/formula-node/index.wxss'), 'utf8')
  for (const cls of ['.f-row', '.f-text', '.f-italic', '.f-roman', '.f-num', '.f-space', '.f-frac', '.f-script', '.f-root', '.f-bigop', '.f-bigop-right', '.f-matrix', '.f-accent', '.f-overline-body', '.f-delim']) {
    assert.ok(nodeWxss.includes(cls), `formula-node.wxss 缺少 ${cls}`)
  }
})

test('示例小程序：miniprogram_npm 与 miniprogram_dist 完全一致（等价构建 npm 产物）', () => {
  const shipped = path.join(exampleDir, 'miniprogram_npm', pkg.name)
  const distFiles = listFiles(distDir)
  const shippedFiles = listFiles(shipped)
  assert.deepEqual(shippedFiles, distFiles)
  for (const rel of distFiles) {
    assert.equal(hash(path.join(shipped, rel)), hash(path.join(distDir, rel)), `示例依赖过期：${rel}`)
  }
})

test('示例小程序：页面、usingComponents 与 WXML 结构有效', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(exampleDir, 'app.json'), 'utf8'))
  assert.ok(appJson.pages.length >= 1)
  for (const page of appJson.pages) {
    for (const ext of ['js', 'json', 'wxml', 'wxss']) {
      assert.ok(fs.existsSync(path.join(exampleDir, `${page}.${ext}`)), `示例缺少 ${page}.${ext}`)
    }
  }
  assert.ok(fs.existsSync(path.join(exampleDir, 'project.config.json')))
  assert.equal(JSON.parse(fs.readFileSync(path.join(exampleDir, 'project.config.json'), 'utf8')).compileType, 'miniprogram')
  assert.ok(fs.existsSync(path.join(exampleDir, 'sitemap.json')))

  const pageJson = JSON.parse(fs.readFileSync(path.join(exampleDir, 'pages/index/index.json'), 'utf8'))
  for (const [tag, target] of Object.entries(pageJson.usingComponents)) {
    const componentJson = path.join(exampleDir, 'miniprogram_npm', `${target}.json`)
    assert.ok(fs.existsSync(componentJson), `页面组件 ${tag} → ${target} 不存在`)
  }
  const pageWxml = fs.readFileSync(path.join(exampleDir, 'pages/index/index.wxml'), 'utf8')
  assertBalancedWxml(assert, pageWxml, 'example/pages/index/index.wxml')
  for (const tag of Object.keys(pageJson.usingComponents)) {
    assert.ok(pageWxml.includes(`<${tag}`), `示例页面没有使用 <${tag}>`)
  }
})

test('示例小程序：页面数据里的公式全部可解析且无未知命令', () => {
  let capturedPage = null
  const previous = globalThis.Page
  globalThis.Page = (def) => { capturedPage = def }
  const pageFile = path.join(exampleDir, 'pages/index/index.js')
  delete require.cache[require.resolve(pageFile)]
  require(pageFile)
  if (previous === undefined) delete globalThis.Page
  else globalThis.Page = previous

  assert.ok(capturedPage)
  const { blocks, inlines } = capturedPage.data
  assert.ok(blocks.length >= 8)
  assert.ok(inlines.length >= 4)
  for (const block of blocks) {
    assert.ok(block.id && block.title && block.tag && block.note)
    const lines = parseLatexLines(block.latex)
    assert.ok(lines.length >= 1, block.id)
    for (const line of lines) {
      walkNodes(line, (node) => {
        if (node.type === 'text' && node.unknown) assert.fail(`${block.id} 含未知命令：${node.text}`)
      })
    }
  }
  for (const inline of inlines) {
    const parts = parseInlineMath(inline.text)
    const rebuilt = parts.map((p) => (p.type === 'text' ? p.text : `$${p.latex}$`)).join('')
    assert.equal(rebuilt, inline.text, inline.id)
    assert.ok(parts.some((p) => p.type === 'math'), `${inline.id} 没有行内公式`)
  }
  assert.equal(typeof capturedPage.onPickSize, 'function')
  assert.equal(typeof capturedPage.onPickWrap, 'function')
  assert.equal(typeof capturedPage.onDark, 'function')
})