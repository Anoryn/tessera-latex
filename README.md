# Tessera · 微信小程序原生 LaTeX 渲染组件

> KaTeX、MathJax 都依赖浏览器 DOM，在 WXML 里跑不了；常见替代是套 `web-view`、转成图片或拼 `rich-text`，排版与交互都会打折扣。Tessera 把一套纯 WXML + WXSS 的 LaTeX 子集渲染器做成原生小程序组件——`npm i tessera-latex`，构建 npm 后直接写 `<formula-view latex="{{...}}" />`。

[![npm version](https://img.shields.io/badge/npm-tessera--latex-4f46e5)](https://www.npmjs.com/package/tessera-latex)
[![license](https://img.shields.io/badge/license-MIT-green)](./LICENSE)
[![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)](./package.json)
[![tests](https://img.shields.io/badge/tests-67%20passing-brightgreen)](#开发与测试)

源自 **Compendium**（考研知识库微信小程序）里自建的公式渲染器。它已经在 **49 个知识文件 / 387 条真实内容**（340 条块级公式 + 1219 处行内公式、673 段中英混排文本）上完整运行，现整理为独立 npm 包。

- 在线示例与源码：<https://github.com/Anoryn/tessera-latex>
- 本地可直接预览：用微信开发者工具导入 [`example/`](./example)（已内置构建好的 `miniprogram_npm`，无需再执行构建 npm）

---

## 为什么不是 KaTeX / MathJax / web-view

| 方案 | 原理 | 在小程序里的问题 |
|---|---|---|
| KaTeX / MathJax | 浏览器 DOM + CSS 排版 | WXML 没有 DOM，无法直接运行；塞进 `web-view` 后字号、滚动、主题都难与原生页面一致，还多一层加载与通信 |
| 服务端 / 构建期转图片 | 公式渲染成 SVG / PNG | 离线不可用或包体暴涨；深色模式、缩放、适配不同字号都受限 |
| `rich-text` | 拼接 HTML 字符串 | 标签白名单受限，分数、根号、矩阵这类需要 flex 叠层的结构排不出来 |
| **Tessera** | 解析成节点树 → 原生 `view` / `text` 递归渲染 | 完全离线、随包发布；颜色与字号跟随页面；超宽行可横向滚动；节点即文本，清晰度不受缩放影响 |

## 特性

- **纯原生**：3 个原生自定义组件（`formula-view` / `inline-math-text` / `formula-node`），不依赖 DOM、WebView、网络、图片服务或任何运行时依赖。
- **覆盖常用数学排版**：分数、上下标（可同时存在）、n 次根号、积分 / 求和 / 极限（上下限堆叠或排在右侧）、7 种矩阵与 `cases` 环境、重音与上划线、`\text{}` / `\mathrm{}` / `\operatorname{}`、希腊字母与常用运算符。
- **自动排版**：关系符与二元运算符自动补间距，一元负号不补；函数名与变量之间留空隙，避免 `\ln a` 显示成 `lna`；数字段切无衬线正体，避免斜体里 `O` / `0` 难分辨。
- **自动分行**：`\quad` / `\qquad` 语义分行；单行超过 `wrap-width`（默认 14em）时只在括号外的标点或大运算符前折行；中文只在标点处断行，绝不在汉字之间断；仍放不下的片段保持完整，由横向滚动兜底。
- **行内混排**：`$...$` 之间按公式渲染，其余按普通文字，中文与公式同排。
- **主题跟随**：默认 `color: inherit`，深色模式跟随页面 CSS 变量；也可用 `color` / `font-size` 属性显式覆盖。
- **快**：解析结果带缓存；340 条块级公式冷解析中位约 19 ms（Node 22 桌面 CPU，约 57 µs/条），行内公式约 3 µs/条。
- **工程化**：TypeScript 编写、零运行时依赖、完整 `.d.ts`、67 项测试（含 387 条真实语料回归）、示例小程序与基准脚本。

## 安装

```bash
npm i tessera-latex
```

然后在微信开发者工具执行 **工具 → 构建 npm**（或在 `project.config.json` 配置 `packNpmManually: true` 与 `packNpmRelationList`）。
构建会把包内 `miniprogram_dist/` 复制到 `miniprogram_npm/tessera-latex/`（`package.json` 的 `miniprogram` 字段已指向该目录）。

> 不想走 npm？也可以直接把 `miniprogram_dist/` 复制进项目，按相对路径注册组件，用法不变。

## 快速开始

`pages/detail/index.json`

```json
{
  "usingComponents": {
    "formula-view": "tessera-latex/components/formula-view/index",
    "inline-math-text": "tessera-latex/components/inline-math-text/index"
  }
}
```

`pages/detail/index.js`

```js
Page({
  data: {
    // 数据来自 JS 字符串时按 JS 规则转义反斜杠
    quadratic: 'ax^2 + bx + c = 0, \\quad x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}',
    condition: '当 $a \\ne 0$ 时，方程的两根为 $x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}$。'
  }
})
```

`pages/detail/index.wxml`

```xml
<!-- 块级公式：\quad 分成两行；字号 20px -->
<formula-view latex="{{quadratic}}" font-size="{{20}}" />

<!-- 中文与行内公式混排 -->
<inline-math-text text="{{condition}}" />
```

> WXML 属性里直接写 LaTeX 时反斜杠原样书写即可；若源码放在 JS 字符串里，需要写成 `\\frac`。完整可运行示例见 [`example/pages/index`](./example/pages/index)。

## 组件 API

### `<formula-view>` 块级公式

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `latex` | `String` | `''` | LaTeX 公式源码 |
| `font-size` | `Number \| String` | `17` | 数字按 `px` 处理（`20` → `20px`）；也可传 `"34rpx"`、`"1.2em"` 等带单位字符串 |
| `wrap-width` | `Number` | `14` | 单行最大宽度，单位 `em`（按字形估算）；传 `0` 关闭自动折行，只保留 `\quad` 分行 |
| `color` | `String` | `''` | 文字颜色；留空继承页面颜色 |

行为说明：

- **分行顺序**：先按顶层 `\quad` / `\qquad` 拆成语义行（行尾作为分隔符的逗号自动去掉），再对仍超过 `wrap-width` 的行按标点 / 大运算符折行。
- **折行底线**：括号内表达式、不含标点的中文片段、矩阵与分数不会从中间拆开；如果单个片段本身超宽，该行保持完整，由 `formula-line` 的横向滚动兜底。
- **颜色继承**：组件根节点为 `color: inherit`，父级设置 `color`（或页面使用 CSS 变量适配深浅色）即可自动生效。

### `<inline-math-text>` 行内混排

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `text` | `String` | `''` | 含 `$...$` 的混排文本；未闭合的单个 `$` 原样保留在文本里 |
| `font-size` | `Number \| String` | `''` | 留空继承父级字号；数字按 `px`，字符串可带 `rpx` / `em` |
| `color` | `String` | `''` | 留空继承父级颜色 |

行内公式内部不换行；单个公式超过容器宽度时自身横向滚动，不会把整段文字撑破。

### `<formula-node>` 底层递归节点

| 属性 | 类型 | 说明 |
|---|---|---|
| `node` | `FormulaNode` | 节点对象，传 `null` 时不渲染；组件在 json 中引用自身完成递归 |

业务代码一般用不到它。需要把公式嵌进自定义布局（例如虚拟列表只渲染可见项）时，可以自己解析后传入：

```js
// 小程序内（构建 npm 后）
const { parseLatex } = require('tessera-latex/index.js')
// Node / 构建脚本内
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

组件默认继承页面的文字颜色与字号，不需要额外配置。推荐用 CSS 变量统一管理：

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

也可以给单个组件传 `color="#4f46e5"`、`font-size="20"` 显式覆盖；更多布局样式直接写在组件标签的 `style` 上即可（宿主节点继承字体与颜色，内部结构由样式隔离保护）。

## 解析 / 排版 API

组件之外，包入口导出了完整内核，适合预解析、宽度估算或自定义渲染：

```js
const {
  parseLatex,          // LaTeX 字符串 → FormulaNode 根节点
  parseLatexLines,     // LaTeX 字符串 → FormulaNode[]（一行一个 row，含 \quad 分行与自动折行）
  parseInlineMath,     // "文字 $x$ 文字" → InlineMathPart[]（text / math 片段）
  measureNodeWidth,    // 估算节点渲染宽度（em），仅用于折行决策
  clearParseCache,     // 清空解析缓存（测试 / 基准用）
  toCssSize,           // 字号入参归一化：17 → "17px"
  FORMULA_LINE_WIDTH_EM, // 默认折行宽度 14
  SYMBOL_MAP, ROMAN_COMMANDS, BIGOP_COMMANDS, INTEGRAL_COMMANDS, LARGE_OPS, ENV_DELIMITERS, DELIMITER_MAP
} = require('tessera-latex')
```

```js
const { parseLatexLines, parseInlineMath } = require('tessera-latex')

parseLatexLines('a=1, \\quad b=2')
// [ { type: 'row', id: 1, children: [...] }, { type: 'row', id: 9, children: [...] } ]

parseInlineMath('当 $a \\ne 0$ 时')
// [
//   { id: 0, type: 'text', text: '当 ' },
//   { id: 1, type: 'math', latex: 'a \\ne 0', node: { type: 'row', ... } },
//   { id: 2, type: 'text', text: ' 时' }
// ]
```

- `parseLatexLines(input, { wrapWidth })`：`wrapWidth` 默认 `14`，传 `0` 关闭自动折行；相同 `wrapWidth|input` 命中缓存（上限 2000 条），返回同一引用。
- `parseInlineMath(source)`：只识别单 `$...$` 配对，不处理 `\$` 转义与 `$$...$$`。
- 类型定义见 [`miniprogram_dist/index.d.ts`](./miniprogram_dist/index.d.ts) 与 [`docs/architecture.md`](./docs/architecture.md#节点模型)。
- 节点树是纯 JSON，可直接 `setData`，也可以脱离小程序在 Node 里做测试、宽度估算或转成其它渲染目标。

## 支持的 LaTeX

覆盖常用数学排版所需子集，完整清单见 [`docs/supported-latex.md`](./docs/supported-latex.md)。速览：

| 类别 | 写法 |
|---|---|
| 分数 | `\frac{}{}` `\dfrac{}{}` `\tfrac{}{}` `\cfrac{}{}` |
| 上下标 | `x_i` `x^2` `x_i^2` `x^{n+1}` `e^{-x}` |
| 根号 | `\sqrt{x}` `\sqrt[3]{x}` `\sqrt[n]{\frac{a}{b}}` |
| 大运算符 | `\sum` `\prod` `\int` `\iint` `\iiint` `\oint` `\lim` `\max` `\min` `\bigcup` `\bigcap` `\bigoplus` `\bigotimes` 等（积分上下限在右侧，其余上下堆叠） |
| 矩阵 / 环境 | `matrix` `pmatrix` `bmatrix` `Bmatrix` `vmatrix` `Vmatrix` `cases`（`&` 分列，`\\` 分行） |
| 重音 / 上划线 | `\overline{}` `\bar{}` `\hat{}` `\widehat{}` `\vec{}` `\tilde{}` `\widetilde{}` |
| 文本 / 字体 | `\text{}` `\textrm{}` `\mathrm{}` `\operatorname{}` `\mathbf{}` `\mathbb{}` `\mathsf{}`（统一按正体渲染） |
| 定界符 | `\left( \right)` `\left[ \right]` `\left\{ \right\}` `\left. \right|` `\langle` `\rangle` `\lvert` `\rvert` `\|` |
| 间距 | `\quad` `\qquad` `\,` `\;` `\:` `\!` `\ `（`\quad`/`\qquad` 在块级公式里作为语义换行） |
| 符号 | 希腊字母、关系符、集合与逻辑符号、箭头、省略号等 155 个映射，见完整清单 |

**状态**：Compendium 387 条真实内容里实际出现过的 **80 个 LaTeX 命令**（含 `\\`、`\,`、`\;`、`\:`、`\ `、`\{`、`\}`、`\|` 等控制符号）全部覆盖；回归测试会断言解析结果中未知命令节点数为 0。

**不支持**（遇到时保留命令名并标记 `unknown: true`，不会抛异常或吞掉整条公式）：

- 宏定义、`\newcommand`、自定义环境；
- `align` / `aligned` / `gather` 等多列对齐环境；
- 颜色、字号切换、`\displaystyle`；
- `\left` / `\right` 不随内容自适应高度（定界符固定 1.55em）；
- 交互能力（选中复制、缩放、点击）与 `$$...$$`、`\$` 转义。

## 设计取舍与实现要点

1. **为什么是递归组件**：公式结构天然递归（行 → 分数 → 分子行 → 上下标 → …）。`formula-node` 在 `index.json` 中引用自身 `"./index"`，9 种节点分支全部写在同一个 WXML 里，无运行时组件拼接开销，也不需要预编译模板。
2. **为什么数字要拆成独立文本节点**：微信部分基础库下 `text` 套 `text` + `wx:for` 不渲染。解析层把包含数字的文本拆成兄弟节点，让模板始终保持「单个 `<text>` 直接渲染」的可靠结构，同时给数字段打上 `sans` 标记。
3. **折行为什么按 em 估算**：小程序拿不到公式的精确排版宽度。`measureNodeWidth` 按字形给保守估值（中文 1em、大写 0.7em、小写 0.53em、关系符 0.85em…），宁可略保守也不让长公式被裁掉；精确宽度交给 WXML 自身布局。
4. **为什么只在标点 / 大运算符前断行**：在运算符后断行会留下「`tan x −`」这种行尾悬空；把 `ln(1+x)` 拆两半则无法阅读。算法只取括号层深为 0 的结构边界；分数是最后退路。
5. **样式隔离与继承**：每个组件 `styleIsolation: 'isolated'`，类名与样式自包含，不污染页面；`:host` 设置 `color: inherit` 并让 `formula-node` 作为 `inline-flex` 参与父级 flex 排版，使深色主题、字号缩放自然生效。
6. **性能**：解析是纯函数，结果按 `wrapWidth|input` 缓存；组件 `observers` + `attached` 双保险初始化，并用 `key` 避免相同入参重复 `setData`；常见列表/搜索反复重渲染同一公式时直接复用上次节点树。

更多实现细节（模块划分、节点模型、折行算法、WXML 映射、兼容性注意点）见 [`docs/architecture.md`](./docs/architecture.md)。

## 真实语料验证

夹具来自 Compendium 的 `src/pkg-content/data/knowledge`（49 个 JSON）：

| 指标 | 数值 |
|---|---|
| 知识条目 | 387（数学二 202 · 数据结构 102 · 做题模板 52 · 前置知识 31） |
| 块级公式 | 340 条 → 默认 14em 下共 850 行，其中 269 条分成多行、85 条触发了 `\quad` 之外的自动折行 |
| 行内公式 | 768 条（去重）/ 1219 处 |
| 含公式的混排文本 | 673 段，拆分后全部可无损还原原文 |
| 语料命令 | 80 个，解析后未知命令节点 **0** 个 |
| 节点规模 | 340 条块级公式折行后共 21,144 个节点 |

`npm test` 会在每次运行时重新验证以上不变量（无异常、无未知命令、无空行、节点 `id` 唯一、折行宽度约束、混排还原、纯函数确定性、缓存行为等）。

### 基准测试（`npm run bench`）

Node v22.23.2，纯 JS 解析 / 排版，桌面 CPU（不代表手机渲染帧率）：

| 场景 | 规模 | 耗时（中位） | 单条 |
|---|---|---|---|
| 块级公式冷解析（清空缓存） | 340 条 → 850 行 / 21,144 节点 | 19.31 ms（最快 17.57 ms） | ≈ 56.8 µs |
| 行内公式解析 | 768 条 | 2.38 ms | ≈ 3.1 µs |
| 混排文本拆分 + 解析 | 673 段 / 1219 处公式 | 4.22 ms | ≈ 6.3 µs |

> 重复运行会有一定波动（桌面 CPU 负载影响），块级公式冷解析通常落在 15–21 ms。`npm run bench` 可随时复测。

## 兼容性与体积

- **基础库**：最低 2.6.1（依赖 `Component` `observers` 与 `:host`），建议 2.10.0+；不使用 Skyline 专属特性，示例采用标准 WebView 渲染写法。
- **构建产物**：32 个文件 / 64.0 KB；其中运行时 JS + 模板 + 样式共 22 个文件、约 55.5 KB，其余 10 个 `.d.ts` 类型声明共 8.5 KB。
- **运行时依赖**：0。不发起任何网络请求，不读写本地存储。
- **npm 包内容**（`package.json#files`）：`miniprogram_dist`、`src`、`docs`、`CHANGELOG.md`、`CONTRIBUTING.md`（`README.md` 与 `LICENSE` 自动包含）。

## 目录结构

```text
tessera/
├── src/
│   ├── parser/                 TypeScript 内核
│   │   ├── types.ts            FormulaNode / InlineMathPart 等公共类型
│   │   ├── symbols.ts          155 个符号映射、环境定界符、间距常量
│   │   ├── tokenizer.ts        词法分析
│   │   ├── parser.ts           递归下降解析 + 运算符 / 函数间距 + 深度保护
│   │   ├── layout.ts           em 宽度估算、\quad 分行、自动折行、数字拆分、缓存
│   │   ├── inline.ts           $...$ 行内混排拆分
│   │   └── ids.ts              节点树稳定渲染 id
│   ├── shared/css.ts           字号入参归一化
│   ├── components/             原生组件源码（index.js/json/wxml/wxss）
│   │   ├── formula-view/
│   │   ├── formula-node/
│   │   └── inline-math-text/
│   └── index.ts                包入口
├── miniprogram_dist/           构建产物（package.json 的 miniprogram 字段）
├── example/                    原生小程序示例（导入微信开发者工具即可预览）
│   ├── pages/index/            10 个块级公式样例 + 6 段行内混排 + 字号 / 折行 / 主题切换
│   └── miniprogram_npm/tessera-latex/   构建脚本同步的「构建 npm」产物
├── scripts/
│   ├── build.mjs               tsc + 复制组件 + 同步示例依赖
│   ├── extract-corpus.mjs      从 Compendium 抽取语料夹具
│   └── benchmark.mjs           真实语料基准测试
├── test/                       67 项测试 + fixtures/corpus.json
├── docs/
│   ├── architecture.md         架构与实现细节
│   └── supported-latex.md      完整支持语法清单
├── package.json · tsconfig.json
├── CHANGELOG.md · CONTRIBUTING.md · LICENSE · README.md
```

## 开发与测试

```bash
npm install
npm run build       # tsc → miniprogram_dist/，复制组件，同步 example/miniprogram_npm/
npm run typecheck   # tsc --noEmit
npm test            # 自动先 build，再跑 67 项测试（node --test）
npm run bench       # 自动先 build，再跑基准测试
npm run corpus      # 可选：从 ../compendium 重新抽取 test/fixtures/corpus.json
```

- 测试使用 Node 内置 `node:test`，无测试框架依赖；`test/components.test.mjs` 用一个最小 `Component` 运行时模拟 `properties` / `observers` / `attached` / `setData`，在 Node 中验证组件接线。
- `test/package.test.mjs` 会检查 npm 包字段、产物结构、WXML 标签配对与 9 种节点分支覆盖、组件 json 路径、示例 `miniprogram_npm` 与产物逐文件哈希一致。
- 预览示例：微信开发者工具 → 导入项目 → 选择 `example/` 目录（`appid` 为测试号 `touristappid`）。

贡献流程与新增 LaTeX 命令的步骤见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)。

## 致谢

- 最初版本为 **Compendium**（考研知识库小程序，作者 Anoryn）而写，感谢它对真实考纲内容的打磨让这套渲染器在 387 条内容上经受住了检验。
- 排版取经于 TeX 的间距规则与 KaTeX 的符号命名，但实现完全独立、面向小程序 `view` / `text` 的能力边界。

## License

[MIT](./LICENSE) © 2026 Anoryn