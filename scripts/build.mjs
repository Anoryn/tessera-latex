#!/usr/bin/env node
/**
 * 构建脚本：
 * 1. tsc 把 src/**.ts 编译到 miniprogram_dist/（CommonJS + .d.ts）
 * 2. 复制原生组件目录 src/components → miniprogram_dist/components
 * 3. 同步 miniprogram_dist → example/miniprogram_npm/<包名>
 *    （等价于微信开发者工具「构建 npm」的产物，示例项目可直接打开预览）
 */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const dist = path.join(root, 'miniprogram_dist')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const require = createRequire(import.meta.url)
const tscBin = require.resolve('typescript/lib/tsc.js')

rmSync(dist, { recursive: true, force: true })
execFileSync(process.execPath, [tscBin, '-p', path.join(root, 'tsconfig.json')], {
  cwd: root,
  stdio: 'inherit'
})
cpSync(path.join(root, 'src/components'), path.join(dist, 'components'), { recursive: true })

const examplePkgDir = path.join(root, 'example/miniprogram_npm', pkg.name)
rmSync(examplePkgDir, { recursive: true, force: true })
mkdirSync(path.dirname(examplePkgDir), { recursive: true })
cpSync(dist, examplePkgDir, { recursive: true })

function collect(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) collect(full, base, out)
    else out.push({ rel: path.relative(base, full).split(path.sep).join('/'), size: statSync(full).size })
  }
  return out
}

const files = collect(dist).sort((a, b) => a.rel.localeCompare(b.rel))
const total = files.reduce((sum, file) => sum + file.size, 0)

console.log(`\n构建完成 → miniprogram_dist/（${files.length} 个文件，${(total / 1024).toFixed(1)} KB）`)
for (const group of ['components/formula-view/', 'components/formula-node/', 'components/inline-math-text/', 'parser/', 'shared/', 'index.']) {
  const groupFiles = files.filter((file) => file.rel.startsWith(group))
  const groupSize = groupFiles.reduce((sum, file) => sum + file.size, 0)
  console.log(`  ${group.padEnd(34)} ${String(groupFiles.length).padStart(2)} 个文件  ${(groupSize / 1024).toFixed(1)} KB`)
}
console.log(`示例依赖已同步 → example/miniprogram_npm/${pkg.name}/`)