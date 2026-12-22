import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const distDir = fileURLToPath(new URL('../miniprogram_dist/', import.meta.url))
const { toCssSize } = require('../miniprogram_dist/index.js')

/** 最小 Component 运行时：捕获定义、模拟 properties / observers / lifetimes / setData */
function loadComponent(relativeFile) {
  let captured = null
  const previous = globalThis.Component
  globalThis.Component = (def) => { captured = def }
  const file = path.join(distDir, relativeFile)
  const resolved = require.resolve(file)
  delete require.cache[resolved]
  require(file)
  if (previous === undefined) delete globalThis.Component
  else globalThis.Component = previous
  assert.ok(captured, `组件没有调用 Component()：${relativeFile}`)
  return captured
}

function createInstance(def, props = {}, options = {}) {
  const properties = {}
  for (const [key, spec] of Object.entries(def.properties ?? {})) {
    properties[key] = structuredClone(spec.value)
  }
  Object.assign(properties, structuredClone(props))
  const inst = {
    properties,
    data: { ...structuredClone(def.data ?? {}), ...structuredClone(properties) },
    setDataCount: 0
  }
  inst.setData = (patch) => {
    inst.setDataCount++
    Object.assign(inst.data, patch)
  }
  for (const [name, fn] of Object.entries(def.methods ?? {})) {
    inst[name] = fn.bind(inst)
  }
  const notify = (changedKeys) => {
    for (const [selector, fn] of Object.entries(def.observers ?? {})) {
      const fields = selector.split(',').map((field) => field.trim())
      if (!changedKeys || fields.some((field) => changedKeys.includes(field))) {
        fn.apply(inst, fields.map((field) => inst.properties[field]))
      }
    }
  }
  inst.setProps = (patch) => {
    Object.assign(inst.properties, structuredClone(patch))
    notify(Object.keys(patch))
  }
  if (!options.skipObservers) notify(null)
  if (!options.skipAttached) def.lifetimes?.attached?.call(inst)
  return inst
}

test('toCssSize：数字 / 数字字符串 / 带单位字符串 / 空值', () => {
  assert.equal(toCssSize(20, '17px'), '20px')
  assert.equal(toCssSize('18', '17px'), '18px')
  assert.equal(toCssSize('34rpx', '17px'), '34rpx')
  assert.equal(toCssSize('1.2em', '17px'), '1.2em')
  assert.equal(toCssSize('', '17px'), '17px')
  assert.equal(toCssSize(null, ''), '')
  assert.equal(toCssSize(undefined, ''), '')
  assert.equal(toCssSize(NaN, '17px'), '17px')
})

test('formula-view：组件配置与属性默认值', () => {
  const def = loadComponent('components/formula-view/index.js')
  assert.equal(def.options.styleIsolation, 'isolated')
  assert.deepEqual(Object.keys(def.properties), ['latex', 'fontSize', 'wrapWidth', 'color'])
  assert.equal(def.properties.fontSize.value, 17)
  assert.equal(def.properties.wrapWidth.value, 14)
  assert.equal(def.properties.color.value, '')
  assert.equal(typeof def.observers['latex, wrapWidth, fontSize, color'], 'function')
  assert.equal(typeof def.methods._apply, 'function')
})

test('formula-view：初始化后得到折行节点与根样式（只 setData 一次）', () => {
  const def = loadComponent('components/formula-view/index.js')
  const inst = createInstance(def, { latex: '\\frac{1}{2}+\\sqrt{x}', fontSize: 20 })
  assert.equal(inst.setDataCount, 1)
  assert.equal(inst.data.lines.length, 1)
  assert.equal(inst.data.lines[0].type, 'row')
  assert.equal(inst.data.rootStyle, 'font-size: 20px;')
  // 节点树里应有 frac 与 root（√ 字形由 WXML 模板静态绘制，不在 text 节点里）
  const nodeTypes = new Set()
  JSON.stringify(inst.data.lines, (key, value) => {
    if (value && typeof value === 'object' && typeof value.type === 'string') nodeTypes.add(value.type)
    return value
  })
  assert.ok(nodeTypes.has('frac'))
  assert.ok(nodeTypes.has('root'))
})

test('formula-view：空 latex 渲染 0 行', () => {
  const def = loadComponent('components/formula-view/index.js')
  for (const latex of ['', undefined, null]) {
    const inst = createInstance(def, latex === undefined ? {} : { latex })
    assert.deepEqual(inst.data.lines, [])
    assert.equal(inst.data.rootStyle, 'font-size: 17px;')
  }
})

test('formula-view：observers 未触发时 attached 兜底', () => {
  const def = loadComponent('components/formula-view/index.js')
  const inst = createInstance(def, { latex: 'a^2+b^2=c^2' }, { skipObservers: true })
  assert.equal(inst.setDataCount, 1)
  assert.equal(inst.data.lines.length, 1)
})

test('formula-view：字号支持数字 / 带单位字符串，color 可显式覆盖', () => {
  const def = loadComponent('components/formula-view/index.js')
  const cases = [
    [{ fontSize: 24 }, 'font-size: 24px;'],
    [{ fontSize: '34rpx' }, 'font-size: 34rpx;'],
    [{ fontSize: '18' }, 'font-size: 18px;'],
    [{ fontSize: 20, color: '#ff0000' }, 'font-size: 20px; color: #ff0000;'],
    [{ color: '  rgb(1, 2, 3)  ' }, 'font-size: 17px; color: rgb(1, 2, 3);'],
    [{ fontSize: 'bad-size', color: '   ' }, 'font-size: bad-size;']
  ]
  for (const [props, expected] of cases) {
    const inst = createInstance(def, { latex: 'x', ...props })
    assert.equal(inst.data.rootStyle, expected, JSON.stringify(props))
  }
})

test('formula-view：latex / wrapWidth 变化时重新计算并生效', () => {
  const def = loadComponent('components/formula-view/index.js')
  const inst = createInstance(def, { latex: 'a=1' })
  assert.equal(inst.data.lines.length, 1)

  inst.setProps({ latex: 'a=1, \\quad b=2' })
  assert.equal(inst.data.lines.length, 2)
  const afterLatex = inst.setDataCount

  // 重复设置相同 latex 命中 key，不会重复 setData
  inst.setProps({ latex: 'a=1, \\quad b=2' })
  assert.equal(inst.setDataCount, afterLatex)

  // \quad 分 2 行；后半段中文在标点处再自动折 1 行 → 共 3 行
  const long = 'a=1, \\quad \\text{有穷性、确定性、可行性、输入、输出}'
  inst.setProps({ latex: long })
  const wrappedLines = inst.data.lines.length
  assert.equal(wrappedLines, 3)
  inst.setProps({ wrapWidth: 0 })
  assert.equal(inst.data.lines.length, 2)
  inst.setProps({ wrapWidth: 14 })
  assert.equal(inst.data.lines.length, 3)
})

test('formula-view：相同公式共享解析缓存（列表场景不重复解析）', () => {
  const def = loadComponent('components/formula-view/index.js')
  const a = createInstance(def, { latex: '\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}' })
  const b = createInstance(def, { latex: '\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}', fontSize: 16 })
  assert.strictEqual(a.data.lines, b.data.lines)
})

test('inline-math-text：中文与行内公式拆分为文本/公式片段', () => {
  const def = loadComponent('components/inline-math-text/index.js')
  assert.equal(def.options.styleIsolation, 'isolated')
  assert.deepEqual(Object.keys(def.properties), ['text', 'fontSize', 'color'])

  const inst = createInstance(def, { text: '已知 $x^2$ 求值' })
  assert.equal(inst.setDataCount, 1)
  assert.deepEqual(inst.data.parts.map((p) => p.type), ['text', 'math', 'text'])
  assert.equal(inst.data.parts[0].text, '已知 ')
  assert.equal(inst.data.parts[1].latex, 'x^2')
  assert.equal(inst.data.parts[1].node.type, 'row')
  assert.equal(inst.data.parts[2].text, ' 求值')
  assert.equal(inst.data.rootStyle, '')

  inst.setProps({ text: '纯文本' })
  assert.equal(inst.data.parts.length, 1)
  assert.equal(inst.data.parts[0].type, 'text')

  const empty = createInstance(def, {})
  assert.deepEqual(empty.data.parts, [])
})

test('inline-math-text：attached 兜底与可选 fontSize / color', () => {
  const def = loadComponent('components/inline-math-text/index.js')
  const fallback = createInstance(def, { text: '$a$' }, { skipObservers: true })
  assert.equal(fallback.data.parts.length, 1)
  assert.equal(fallback.data.parts[0].type, 'math')

  const styled = createInstance(def, { text: '$a$', fontSize: 30, color: '#123456' })
  assert.equal(styled.data.rootStyle, 'font-size: 30px; color: #123456;')
  const rpx = createInstance(def, { text: '文本', fontSize: '28rpx' })
  assert.equal(rpx.data.rootStyle, 'font-size: 28rpx;')
})

test('formula-node：底层组件只接收 node，样式隔离', () => {
  const def = loadComponent('components/formula-node/index.js')
  assert.equal(def.options.styleIsolation, 'isolated')
  assert.deepEqual(Object.keys(def.properties), ['node'])
  assert.equal(def.properties.node.type, Object)
  assert.equal(def.properties.node.value, null)
})

test('组件 json：usingComponents 指向真实存在的组件', () => {
  const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(distDir, rel), 'utf8'))
  for (const name of ['formula-view', 'formula-node', 'inline-math-text']) {
    const dir = path.join(distDir, 'components', name)
    const json = readJson(path.join('components', name, 'index.json'))
    assert.equal(json.component, true)
    assert.ok(Object.keys(json.usingComponents).length > 0, name)
    for (const target of Object.values(json.usingComponents)) {
      const base = path.resolve(dir, target)
      for (const ext of ['.js', '.json', '.wxml', '.wxss']) {
        assert.ok(fs.existsSync(base + ext), `${name} → ${target}${ext} 不存在`)
      }
    }
  }
  const nodeJson = readJson('components/formula-node/index.json')
  assert.equal(nodeJson.usingComponents['formula-node'], './index')
})