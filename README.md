# tessera-latex

[![npm version](https://img.shields.io/npm/v/tessera-latex.svg)](https://www.npmjs.com/package/tessera-latex)
[![npm license](https://img.shields.io/npm/l/tessera-latex.svg)](https://github.com/Anoryn/tessera-latex/blob/main/LICENSE)
[![miniprogram base library](https://img.shields.io/badge/微信基础库-%E2%89%A5%202.6.1-07c160)](https://github.com/Anoryn/tessera-latex#环境要求)

微信小程序原生 LaTeX 渲染组件。使用纯 WXML + WXSS 排版数学公式，**不依赖 WebView、DOM、KaTeX / MathJax、字体文件、图片服务或网络请求**，安装后即可离线渲染。

- **3 个原生自定义组件**：`<formula-view>`（块级公式）、`<inline-math-text>`（`$...$` 与中文混排）、`<formula-node>`（底层递归节点）
- **常用数学排版**：分数、上下标、n 次根号、积分 / 求和 / 极限、7 种矩阵与 `cases` 环境、重音与上划线、`\text{}` / `\mathrm{}` / `\operatorname{}`、希腊字母与运算符
- **面向移动端窄屏**：`\quad` 语义分行、按宽度估算自动折行、中文只在标点处断行、超宽片段横向滚动兜底
- **主题跟随**：文字颜色与字号默认继承页面，深色模式与字号调节无需额外适配
- **零运行时依赖**：TypeScript 编写，提供完整 `.d.ts` 类型声明；构建产物约 64 KB（运行时代码约 56 KB）
- **经过真实内容验证**：在 49 个知识文件 / 387 条真实内容（340 条块级公式、768 条去重行内公式、673 段混排文本）上完成回归

项目源自作者的知识库小程序 **Compendium** 中自建的公式渲染器，现独立为通用 npm 组件包。

## 目录

- [环境要求](#环境要求)
- [安装](#安装)
- [快速开始](#快速开始)
- [组件 API](#组件-api)
  - [`<formula-view>` 块级公式](#formula-view-块级公式)
  - [`<inline-math-text>` 行内混排](#inline-math-text-行内混排)
  - [`<formula-node>` 底层递归节点](#formula-node-底层递归节点)
- [主题与深色模式](#主题与深色模式)
- [JavaScript API](#javascript-api)
- [支持的 LaTeX 语法](#支持的-latex-语法)
- [常见问题](#常见问题)
- [兼容性、体积与性能](#兼容性体积与性能)
- [示例与文档](#示例与文档)
- [开发与测试](#开发与测试)
- [License](#license)
- [Author](#author)

## 环境要求

| 项目 | 要求 |
|---|---|
| 微信小程序基础库 | ≥ 2.6.1（依赖 `Component` `observers` 与 `:host` 选择器），建议 2.10.0 及以上 |
| 小程序类型 | 原生微信小程序（使用标准自定义组件，不使用 Skyline 专属特性） |
| Node.js | ≥ 18（仅构建、测试与类型检查需要；小程序运行时不需要 Node.js） |

## 安装

```bash
npm install tessera-latex
```

安装后在微信开发者工具中执行 **工具 → 构建 npm**（或在 `project.config.json` 中配置 `packNpmManually: true` 与 `packNpmRelationList`）。

构建会把包内的 `miniprogram_dist/` 目录复制到 `miniprogram_npm/tessera-latex/`（`package.json` 的 `miniprogram` 字段已指向该目录）。

> 不使用 npm 时，也可以直接把 `miniprogram_dist/` 复制到小程序项目中，并通过相对路径注册组件，用法不变。

## 快速开始

**1. 在页面配置中注册组件** — `pages/detail/index.json`

```json
{
  "usingComponents": {
    "formula-view": "tessera-latex/components/formula-view/index",
    "inline-math-text": "tessera-latex/components/inline-math-text/index"
  }
}
```

**2. 准备数据** — `pages/detail/index.js`

```js
Page({
  data: {
    // 写在 JS 字符串里时，反斜杠需要按 JS 规则转义
    quadratic: 'ax^2 + bx + c = 0, \\quad x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}',
    condition: '当 $a \\ne 0$ 时，方程的两根为 $x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}$。'
  }
})
```

**3. 在模板中使用** — `pages/detail/index.wxml`

```xml
<!-- 块级公式：\quad 分成两行；字号 20px -->
<formula-view latex="{{quadratic}}" font-size="{{20}}" />

<!-- 中文与行内公式混排 -->
<inline-math-text text="{{condition}}" />
```

注意事项：

- WXML 属性中直接书写 LaTeX 时，反斜杠按原样书写；写在 JS 字符串中时需写成 `\\frac`。
- WXML 属性名使用连字符形式：`font-size`、`wrap-width`（对应组件属性 `fontSize`、`wrapWidth`）。

## 组件 API

### `<formula-view>` 块级公式

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `latex` | `String` | `''` | LaTeX 公式源码 |
| `font-size` | `Number \| String` | `17` | 数字按 `px` 处理（`20` → `20px`）；也可传 `"34rpx"`、`"1.2em"` 等带单位字符串 |
| `wrap-width` | `Number` | `14` | 单行最大宽度，单位 `em`（按字形估算）；传 `0` 关闭自动折行，只保留 `\quad` 分行 |
| `color` | `String` | `''` | 文字颜色；留空时继承页面颜色 |

**分行规则**

1. 先按顶层 `\quad` / `\qquad` 拆成语义行（行尾作为分隔符的逗号会自动去掉），再对仍超过 `wrap-width` 的行做自动折行。
2. 自动折行只在括号层深为 0 的标点或大运算符之前断开；分数是最后退路。所有运算符都保留在行尾，不产生悬空运算符。
3. 括号内表达式、不含标点的中文片段、矩阵与分数不会从中间拆开；如果单个片段本身超宽，该行保持完整，由横向滚动兜底。
4. 嵌套在分数、根号、矩阵、`\text{}` 内部的 `\quad` 不参与分行，仍按 0.6em 间距渲染。

### `<inline-math-text>` 行内混排

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `text` | `String` | `''` | 含 `$...$` 的混排文本；未闭合的单个 `$` 原样保留在文本中 |
| `font-size` | `Number \| String` | `''` | 留空继承父级字号；数字按 `px`，字符串可带 `rpx` / `em` 等单位 |
| `color` | `String` | `''` | 文字颜色；留空继承父级颜色 |

- 只识别单 `$...$` 配对，不处理 `\$` 转义与 `$$...$$` 展示公式。
- 行内公式内部不换行；单个公式超过容器宽度时自身横向滚动，不会撑破整段文字。

### `<formula-node>` 底层递归节点

| 属性 | 类型 | 说明 |
|---|---|---|
| `node` | `FormulaNode` | 由 `parseLatex` / `parseLatexLines` 产出的节点对象；传 `null` 时不渲染 |

组件在 `index.json` 中引用自身完成递归，业务代码通常不需要直接使用它。需要将公式嵌入自定义布局（例如虚拟列表只渲染可见项）时，可自行解析后传入：

```js
// 小程序内（构建 npm 之后）
const { parseLatex } = require('tessera-latex/index.js')

// Node.js / 构建脚本内
// const { parseLatex } = require('tessera-latex')

const node = parseLatex('\\frac{1}{2}')
this.setData({ node })
```

```json
{
  "usingComponents": {
    "formula-node": "tessera-latex/components/formula-node/index"
  }
}
```

```xml
<formula-node node="{{node}}" />
```

## 主题与深色模式

组件根节点默认 `color: inherit` 与 `font-size: inherit`，会跟随父级文字颜色与字号，不需要额外主题配置。推荐使用 CSS 变量统一管理：

```css
page {
  --text-1: #1f2430;
}

@media (prefers-color-scheme: dark) {
  page {
    --text-1: #e8eaf2;
  }
}

.formula-card {
  color: var(--text-1); /* formula-view / inline-math-text 自动跟随 */
}
```

也可以给单个组件传入 `color="#4f46e5"`、`font-size="20"` 显式覆盖；其他布局样式直接写在组件标签的 `style` 上即可（宿主节点继承字体与颜色，内部样式的隔离由组件自身维护）。

## JavaScript API

除组件外，包入口还导出了解析 / 排版内核，适用于预解析、宽度估算或自定义渲染。

**引入方式**

- 小程序内（构建 npm 后）：`const api = require('tessera-latex/index.js')`
- Node.js / 构建脚本：`const api = require('tessera-latex')`

| 导出 | 类型 | 说明 |
|---|---|---|
| `parseLatex(input)` | `(string \| null \| undefined) => FormulaNode` | 把 LaTeX 源码解析为节点树根节点（`row`） |
| `parseLatexLines(input, options?)` | `(string, { wrapWidth?: number }) => FormulaNode[]` | 解析并按 `wrapWidth`（默认 `14`，`0` 关闭）折成若干行，每行一个 `row` 节点 |
| `parseInlineMath(source)` | `(string \| null \| undefined) => InlineMathPart[]` | 按 `$...$` 拆分混排文本，返回 `text` / `math` 片段数组 |
| `measureNodeWidth(node)` | `(FormulaNode \| undefined) => number` | 估算节点渲染宽度（单位 `em`），用于折行决策 |
| `clearParseCache()` | `() => void` | 清空解析缓存（测试 / 基准用） |
| `toCssSize(value, fallback)` | `(unknown, string) => string` | 字号入参归一化，例如 `17` → `"17px"` |
| `FORMULA_LINE_WIDTH_EM` | `number` | 默认折行宽度，值为 `14` |
| `SYMBOL_MAP`、`ROMAN_COMMANDS`、`BIGOP_COMMANDS`、`INTEGRAL_COMMANDS`、`LARGE_OPS`、`ENV_DELIMITERS`、`DELIMITER_MAP` | 常量 | 符号表与排版常量，可用于扩展或工具脚本 |

**示例**

```js
const { parseLatexLines, parseInlineMath } = require('tessera-latex')

parseLatexLines('a=1, \\quad b=2')
// [
//   { type: 'row', id: 1, children: [...] },
//   { type: 'row', id: 9, children: [...] }
// ]

parseInlineMath('当 $a \\ne 0$ 时')
// [
//   { id: 0, type: 'text', text: '当 ' },
//   { id: 1, type: 'math', latex: 'a \\ne 0', node: { type: 'row', ... } },
//   { id: 2, type: 'text', text: ' 时' }
// ]
```

说明：

- `parseLatexLines` 按 `wrapWidth|input` 缓存结果（上限 2000 条），相同入参返回同一数组引用。
- 节点树是纯 JSON，可直接 `setData`，也可脱离小程序在 Node.js 中做测试、宽度估算或转换为其他渲染目标。
- 完整类型定义见 `miniprogram_dist/index.d.ts`；节点模型与算法细节见 [docs/architecture.md](https://github.com/Anoryn/tessera-latex/blob/main/docs/architecture.md)。

## 支持的 LaTeX 语法

覆盖数学模式常用子集，完整清单见 [docs/supported-latex.md](https://github.com/Anoryn/tessera-latex/blob/main/docs/supported-latex.md)。

| 类别 | 写法 |
|---|---|
| 分数 | `\frac{}{}` `\dfrac{}{}` `\tfrac{}{}` `\cfrac{}{}` |
| 上下标 | `x_i` `x^2` `x_i^2` `x^{n+1}` `e^{-x}` |
| 根号 | `\sqrt{x}` `\sqrt[3]{x}` `\sqrt[n]{\frac{a}{b}}` |
| 大运算符 | `\sum` `\prod` `\coprod` `\int` `\iint` `\iiint` `\oint` `\lim` `\max` `\min` `\bigcup` `\bigcap` `\bigoplus` `\bigotimes` 等 |
| 矩阵 / 环境 | `matrix` `pmatrix` `bmatrix` `Bmatrix` `vmatrix` `Vmatrix` `cases`（`&` 分列，`\\` 分行） |
| 重音 / 上划线 | `\overline{}` `\bar{}` `\hat{}` `\widehat{}` `\vec{}` `\tilde{}` `\widetilde{}` |
| 文本 / 字体 | `\text{}` `\textrm{}` `\mathrm{}` `\operatorname{}` `\mathbf{}` `\mathbb{}` `\mathsf{}`（统一按正体渲染） |
| 定界符 | `\left( … \right)` `\left[ … \right]` `\left\{ … \right\}` `\left. … \right\|` `\langle` `\rangle` `\lvert` `\rvert` `\|` |
| 间距 | `\quad` `\qquad` `\,` `\;` `\:` `\!` `\ `（`\quad` / `\qquad` 在块级公式中作为语义换行） |
| 符号 | 希腊字母、关系符、集合与逻辑符号、箭头、省略号等共 155 个映射 |

- 积分族（`\int` `\iint` `\iiint` `\oint`）上下限排在符号右侧；`\sum` `\prod` `\lim` 等上下堆叠。
- 回归语料中实际出现过的 80 个 LaTeX 命令（含 `\\`、`\,`、`\;`、`\:`、`\ `、`\{`、`\}`、`\|` 等控制符号）全部覆盖；测试断言未知命令节点数为 0。

**不支持的写法**（不会抛异常，命令名会保留为文本节点并标记 `unknown: true`）：

- 宏定义、`\newcommand`、`\def`、自定义环境；
- `align` / `aligned` / `gather` / `array` 等对齐环境；
- 颜色、字号切换、`\displaystyle` / `\textstyle`；
- `\left` / `\right` 不随内容自适应高度（定界符固定 1.55em）；
- 交互能力（选中复制、缩放、点击）。

## 常见问题

| 现象 | 原因与处理 |
|---|---|
| 页面空白，没有公式 | 未执行「构建 npm」，或页面 json 未注册组件。确认 `miniprogram_npm/tessera-latex/components/formula-view/index.json` 存在 |
| 页面直接显示 `\frac{1}{2}` 原文 | LaTeX 被放进了普通 `<text>` 节点；改用 `<formula-view latex="{{...}}" />` |
| 个别命令显示为斜体英文 | 该命令不在支持子集中，节点带 `unknown: true`。可用 `parseLatex` 检查后提交 issue |
| `font-size` / `wrap-width` 不生效 | 基础库低于 2.6.1（`observers` 不受支持），请升级基础库；确认属性名使用连字符写法 |
| 长公式右侧超出卡片，但可左右滑动 | 预期行为：不可拆分的片段保持完整，由横向滚动兜底 |
| 深色模式下公式颜色不跟随 | 父级容器需要设置 `color`（或通过 CSS 变量），组件默认继承父级颜色 |
| 行内公式被压成竖排 | 父级容器不应给 `inline-math-text` 或公式所在行设置过窄的固定宽度；组件内部已禁止公式换行 |

## 兼容性、体积与性能

| 项目 | 数值 |
|---|---|
| 最低基础库 | 2.6.1（建议 2.10.0+） |
| 运行时依赖 | 0（不发起网络请求，不读写本地存储） |
| 构建产物 | 32 个文件 / 64.0 KB；其中运行时 JS + 模板 + 样式 22 个文件约 55.5 KB，10 个 `.d.ts` 共 8.5 KB |
| 发布包（`npm pack`） | 61 个文件；压缩包约 53 KB，解压约 171 KB |
| 块级公式冷解析（340 条） | 中位约 19 ms（Node v22，桌面 CPU，约 57 µs/条） |
| 行内公式解析（768 条） | 约 2.4 ms（约 3 µs/条） |
| 混排文本拆分（673 段 / 1219 处公式） | 约 4 ms |

- 解析结果按 `wrapWidth|input` 缓存；组件侧用 `key` 去重，相同入参不会重复 `setData`。
- `npm run bench` 可在本地复测（桌面 CPU 存在负载波动，块级冷解析通常落在 15–21 ms）。

**npm 包内容**（`package.json#files`）：`miniprogram_dist`、`src`、`docs`、`CHANGELOG.md`、`CONTRIBUTING.md`；`README.md`、`LICENSE` 与 `package.json` 自动包含。测试、示例与构建脚本不进入 npm 包，但保留在 GitHub 仓库中。

## 示例与文档

- GitHub 仓库：<https://github.com/Anoryn/tessera-latex>
- 问题反馈：<https://github.com/Anoryn/tessera-latex/issues>
- 示例小程序：[example/](https://github.com/Anoryn/tessera-latex/tree/main/example)（用微信开发者工具导入该目录即可预览，已内置 `miniprogram_npm`，`appid` 为测试号 `touristappid`）
- 架构与实现细节：[docs/architecture.md](https://github.com/Anoryn/tessera-latex/blob/main/docs/architecture.md)
- 支持的 LaTeX 语法：[docs/supported-latex.md](https://github.com/Anoryn/tessera-latex/blob/main/docs/supported-latex.md)
- 版本记录：[CHANGELOG.md](https://github.com/Anoryn/tessera-latex/blob/main/CHANGELOG.md)
- 贡献指南：[CONTRIBUTING.md](https://github.com/Anoryn/tessera-latex/blob/main/CONTRIBUTING.md)

## 开发与测试

```bash
npm install
npm run build       # tsc → miniprogram_dist/，复制组件，同步 example/miniprogram_npm/
npm run typecheck   # tsc --noEmit
npm test            # 自动先 build，再运行 67 项 node --test 测试
npm run bench       # 自动先 build，再运行真实语料基准测试
```

- 测试使用 Node.js 内置 `node:test`，无第三方测试框架依赖；覆盖解析、排版、行内混排、组件运行时接线、387 条真实语料回归与 npm 包完整性。
- `test/components.test.mjs` 使用最小 `Component` 运行时模拟 `properties` / `observers` / `attached` / `setData`，在 Node.js 中验证组件逻辑。
- `test/package.test.mjs` 检查 npm 字段、产物结构、WXML 标签配对与 9 种节点分支覆盖、组件 json 路径，以及 `example/miniprogram_npm` 与构建产物的逐文件哈希一致性。
- 语料夹具 `test/fixtures/corpus.json` 已提交在仓库中；维护者可执行 `npm run corpus -- --data <Compendium 的 src/pkg-content/data/knowledge>` 重新生成。
- `miniprogram_dist/` 与 `example/miniprogram_npm/tessera-latex/` 为提交进仓库的构建产物，修改 `src/` 后请执行 `npm run build`，不要手工编辑这两处。

## License

[MIT](./LICENSE) © 2026 Anoryn

## Author

**Anoryn** · GitHub: <https://github.com/Anoryn>