# 架构与实现细节

本文说明 Tessera 如何把一段 LaTeX 字符串变成小程序里的原生节点，以及为什么这样分层。
只想尽快用起来的读者看 [README](../README.md) 就够了；想改内核或排查渲染问题再看这里。

## 总览

```mermaid
flowchart LR
    subgraph Input["输入"]
        A["LaTeX 字符串"]
        B["含 $...$ 的混排文本"]
    end

    subgraph Kernel["解析 / 排版内核（src/parser，纯 TypeScript）"]
        T["tokenizer.ts<br/>词法分析"] --> P["parser.ts<br/>递归下降解析"]
        S["symbols.ts<br/>符号表 / 间距常量"] -.-> P
        P --> N["FormulaNode 树"]
        N --> L["layout.ts<br/>\\quad 分行 + em 宽度折行 + 数字拆分 + 缓存"]
        N --> I["inline.ts<br/>$...$ 拆分"]
        L --> O["FormulaNode[]<br/>（一行一个 row）"]
    end

    subgraph UI["原生组件（src/components）"]
        V["formula-view"] --> R["formula-node<br/>递归渲染 9 种节点"]
        M["inline-math-text"] --> R
        R --> W["view / text<br/>WXML + WXSS"]
    end

    A --> T
    B --> I
    O --> V
    I --> M
```

- **内核不感知小程序**：`src/parser` 只做字符串 → 纯 JSON 节点树，可在 Node 中直接跑测试与基准。
- **组件不感知 LaTeX**：`formula-node` 只认 `FormulaNode`，按 `node.type` 分派；`formula-view` 只负责把属性变化转成 `parseLatexLines` 调用。
- **一份节点树多种用途**：组件渲染、`measureNodeWidth` 折行决策、测试断言都基于同一份结构。

## 模块职责

| 文件 | 职责 |
|---|---|
| `src/parser/types.ts` | `FormulaNode`、`FormulaMatrixRow`、`InlineMathPart`、`ParseLatexLinesOptions` |
| `src/parser/symbols.ts` | 155 个命令 → Unicode 映射、正体命令集、大型运算符集、积分族、环境定界符、关系符 / 二元运算符 / 括号集合、函数名集合 |
| `src/parser/tokenizer.ts` | 把源码切成 `cmd`（`\frac`、`\,`、`\{`、`\ `）、`char`、`special`（`{ } _ ^ &`）；`\\` 归一为 `rowsep`；丢弃空白 |
| `src/parser/parser.ts` | 递归下降解析、`\frac` / `\sqrt` / 重音 / 字体 / 环境分支；运算符与函数间距；最大嵌套深度 64 保护；`parseLatex` 入口 |
| `src/parser/layout.ts` | `measureNodeWidth` 宽度估算、`\quad` 语义分行、括号外断点查找、分数兜底、超宽行折行、数字拆分、结果缓存、`parseLatexLines` 入口 |
| `src/parser/inline.ts` | `parseInlineMath`：把混排文本拆成 `text` / `math` 片段 |
| `src/parser/ids.ts` | 为节点树分配稳定渲染 `id`（WXML `wx:key` 用） |
| `src/shared/css.ts` | `toCssSize`：数字 / 数字字符串 / 带单位字符串 → CSS 字号 |
| `src/components/formula-view/` | 块级公式组件：属性 → `parseLatexLines` → 多行 `formula-node` |
| `src/components/formula-node/` | 递归节点组件：9 种 `node.type` 分支，json 中自引用 |
| `src/components/inline-math-text/` | 行内混排组件：`text` → `parseInlineMath` → 文本 / 行内 `formula-node` |

## 节点模型

```ts
interface FormulaNode {
  type: 'row' | 'text' | 'frac' | 'script' | 'root' | 'bigop' | 'matrix' | 'accent' | 'space'
  id?: number                 // 渲染 key，同一次解析结果（跨所有行）内唯一
  // text
  text?: string
  italic?: boolean            // 变量、希腊字母 → 衬线斜体
  roman?: boolean             // 数字、运算符、函数名、\text{} → 无衬线正体
  sans?: boolean              // 数字段 → 无衬线正体（优先于 roman）
  spacing?: 'relation' | 'binary'  // \bmod / \mid 等文本节点参与自动间距
  unknown?: boolean           // 未知命令兜底（保留命令名，诊断用）
  // 容器 / 结构
  children?: FormulaNode[]    // row
  numerator?: FormulaNode     // frac
  denominator?: FormulaNode
  base?: FormulaNode          // script
  sup?: FormulaNode
  sub?: FormulaNode
  radicand?: FormulaNode      // root
  index?: FormulaNode         // \sqrt[n] 的 n
  op?: string                 // bigop：∑ ∏ ∫ lim …
  limitPosition?: 'stack' | 'right'
  large?: boolean             // bigop：是否 1.55em 放大
  rows?: FormulaMatrixRow[]   // matrix：{ id, cells: FormulaNode[] }[]，& 分列、\\ 分行
  delimiters?: [string, string]
  accent?: 'overline' | 'bar' | 'hat' | 'vec' | 'tilde'   // accent（widehat/widetilde 归一为 hat/tilde）
  child?: FormulaNode
  space?: string              // space：'0.22em' 等
}
```

示例：`\frac{a}{b}` 解析结果（省略间距节点）大致为：

```json
{
  "type": "row",
  "id": 1,
  "children": [
    {
      "type": "frac",
      "id": 2,
      "numerator": { "type": "row", "id": 3, "children": [{ "type": "text", "id": 4, "text": "a", "italic": true, "roman": false }] },
      "denominator": { "type": "row", "id": 5, "children": [{ "type": "text", "id": 6, "text": "b", "italic": true, "roman": false }] }
    }
  ]
}
```

`parseLatexLines` 返回 `FormulaNode[]`，每个元素是一行 `{ type: 'row', id, children }`，可直接 `setData` 或喂给 `<formula-node>`。

## 解析流程（parser.ts）

1. **词法**：`\` 后连续字母为一个 `cmd`；`\\` → `rowsep`；`\,` `\;` `\:` `\!` 及 `\{` `\}` `\|` `\ ` 等单字符转义保留为 `cmd`；`{}_^&` 为 `special`；其余空白丢弃，其它字符为 `char`。
2. **递归下降**：`parseRow` 循环读取原子（`parseAtom`）并吞掉紧随的 `^` / `_`（`parseScripts`，顺序无关）。`parseGroup` 处理 `{...}`，维护嵌套深度；超过 64 层时跳过整组内容，防止异常数据耗尽调用栈。
3. **命令分派**：
   - 结构命令：`\frac` 族、`\sqrt[n]{}`、`\left` / `\right`、字体命令（`romanize` 整组转正体）、重音命令、间距命令（`\quad` → `space 0.6em` 等）。
   - 环境：`\begin{env}` → `readEnvName` → 循环读取 `&`（分列）与 `\\`（分行）直到 `\end{env}`；未知环境按无定界符矩阵处理。
   - 大型运算符：`BIGOP_COMMANDS` 直接消费后面的 `_` / `^` 作为 `sub` / `sup`；积分族 `INTEGRAL_COMMANDS` 用 `limitPosition: 'right'`，其余 `'stack'`；`LARGE_OPS` 决定 `large`。
   - 符号：查 `SYMBOL_MAP`，`ROMAN_COMMANDS` 决定正体还是斜体。
   - `\bmod` / `\mid` / `\{` `\}` `\|` `\ `：没有独立 Unicode 形态或需要特殊间距，直接返回带 `roman` / `spacing` 的文本或间距节点（见下）。
   - 兜底：未知命令保留命令名为斜体文本并标记 `unknown: true`，后续内容继续解析。
4. **间距后处理**（`parseRow` 末尾）：
   - `withOperatorSpacing`：关系符两侧 0.22em、二元运算符两侧 0.16em；行首 / 左括号后 / 另一运算符后的 `-`、`+` 之外二元符视为一元，不补内侧间距；紧邻括号或运算符时只补外侧。`node.spacing` 让 `\bmod`（binary）、`\mid`（relation）复用同一规则。
   - `withFunctionSpacing`：`\sin` `\cos` `\ln` 等函数名后接字母、分数、根号、上下标时补 0.14em。
5. **编号**：`parseLatex` 结束前调用 `assignIds`，前序遍历编号 1..n。

### 为什么数字要拆成兄弟文本节点

微信部分基础库下 `text` 套 `text` + `wx:for` 不渲染，因此模板坚持「`node.type === 'text'` 时只渲染一个 `<text>`」。`layout.ts` 的 `splitNumericSubNodes` 把包含数字的文本拆成 `abc` / `123` / `def` 兄弟节点，数字段带 `sans: true`；拆分后统一重排 `id`（放进同一棵临时 row 调用 `assignIds`），保证跨行也唯一。

## 排版流程（layout.ts）

### 宽度估算

`measureNodeWidth(node)` 给出 em 估值（不追求像素级精确，只用于折行决策）：

| 字形 | 宽度（em） | | 字形 | 宽度（em） |
|---|---|---|---|---|
| 中文（CJK） | 1.00 | | 字母 | 大写 0.70 / 小写 0.53 |
| 数字 | 0.53 | | 括号 `()[]\|` | 0.38 |
| 逗号分号冒号 | 0.28 | | 引号撇号 | 0.30 |
| `+-=<>` | 0.68 | | 关系符 / 箭头 | 0.85 |
| 积分求和根号 | 0.90 | | 其它 | 0.60 |
| 希腊字母 | 大写 0.72 / 小写 0.62 | | `space` | 解析 `node.space` 的数值 |

复合节点：`frac = max(分子, 分母) + 0.6`；`script = base + max(sup, sub) × 0.72 + 0.12`；`root = index × 0.68 + 0.05 + 1.1 + radicand + 0.2`；`matrix = 最宽行（每格 + 0.8）+ 定界符 0.4/个`；`bigop` 按 `limitPosition` 区分堆叠与右侧。

### 分行与折行顺序

1. **语义分行**：遍历顶层 `children`，遇到 `\quad`（0.6em）或 `\qquad`（1.2em）的 `space` 节点就切开；如果上一行末尾是逗号文本节点则去掉它。嵌套在分组里的 `\quad` 不受影响。
2. **自动折行**（`wrapWidth > 0`）：对每个语义行调用 `wrapWideLine`：
   - 先 `flattenRow` 展平嵌套 row（`\text{}` 的分组结果），这样中文标点也能成为断点；
   - 若总宽 ≤ 限制则原样返回；
   - 找断点 `findBreakCuts`：括号层深为 0 处，① 下一个节点是 `bigop` / `matrix` 且当前节点不是 `space`；② 当前节点是正体标点（`, ; : ， ； 。 ： 、`）且下一个节点不是禁止行首符号（关系符、标点、`+ - − × · ( [ { < >`）；
   - 若某片段仍超宽，再找 `findFractionCuts`：层深 0 的 `frac` 前的合法位置（前一个非空白节点不是禁止行首符号）整体挪到下一行；
   - 从尾段往前装行，尽量让最后一行不只剩单个符号；倒序后去掉每行首尾无意义的 `space` 节点。
3. **兜底**：没有合法断点的超宽片段（长括号表达式、长矩阵、无标点中文、长分数）保持完整一行；`formula-line` 的 `overflow-x: auto; white-space: nowrap` 提供横向滚动。
4. **缓存**：`parseLatexLines` 以 `` `${wrapWidth}|${input}` `` 为 key 缓存结果（上限 2000 条），同屏重复公式直接复用同一节点树引用。

### 行内混排（inline.ts）

`parseInlineMath` 用 `/\$([^$]+)\$/g` 扫描：未匹配到的前置文字 → `{ type: 'text', text }`；匹配到的内部 → `{ type: 'math', latex, node: parseLatex(latex) }`；末尾剩余文字 → `text`。片段按出现顺序编号 `id`。

## 原生组件接线

### formula-view

```js
properties: { latex, fontSize(默认 17), wrapWidth(默认 14), color }
data:       { lines: [], rootStyle: 'font-size: 17px;' }
observers:  'latex, wrapWidth, fontSize, color' → this._apply(...)
lifetimes:  attached → this._apply(false)
```

- `_apply` 把属性归一化后拼出 `key = wrapWidth|fontSize|color|latex`，与 `this._lastKey` 相同则直接跳过，避免 `observers` 与 `attached` 重复 `setData`、也避免同一公式重复计算。
- `wrapWidth` 非法或缺失时回退 14；`0` 合法（关闭自动折行）。
- `rootStyle` 由 `font-size: toCssSize(...)` 与可选 `color` 组成；颜色默认不输出，交给 `color: inherit`。
- WXML：`<view class="formula-view" style="{{rootStyle}}">` 内 `wx:for="{{lines}}" wx:key="id"` 每行一个 `<formula-node node="{{line}}" />`。

### formula-node

- `properties: { node: Object }`，无逻辑；WXML 顶层是 9 个连续的 `wx:if / wx:elif` 分支，与 `FormulaNodeType` 一一对应。
- `index.json` 里 `"formula-node": "./index"` 自引用完成递归。
- 每个 `wx:for` 都带 `wx:key="id"`（矩阵行 `{ id, cells }` 让行也有 key），减少列表复用错位与开发者工具告警。
- 样式：`:host { display: inline-flex; align-items: center; flex-shrink: 0; vertical-align: middle; color: inherit; font-size: inherit; }`，内部沿用 Compendium 的 `.f-*` 类名；定界符 / 分数线 / 上划线使用 `currentColor`，随文字颜色变化。
- 根号「√」、重音符号「→ ^ ~」、大运算符字形由模板静态文本绘制（不在节点树 `text` 字段里）；测试断言节点类型而非拼接 `visibleText` 来覆盖这些分支。

### inline-math-text

- `properties: { text, fontSize(默认 ''), color(默认 '') }`；`observers` + `attached` 与 `formula-view` 相同的 key 去重策略。
- WXML 根节点是 `block` 循环：`part.type === 'math'` 渲染 `<view class="rich-math"><formula-node node="{{part.node}}" /></view>`，否则 `<text class="rich-text">{{part.text}}</text>`。
- **块级容器内标签紧贴写**（同一行），避免 WXML 标签间换行空白在 inline 布局里变成可见间隙；flex 容器（`.f-row` 等）内的换行空白会被 flex 忽略，所以 formula-node 模板按分支换行保持可读。

## 踩坑与兼容性记录

| 问题 | 处理 |
|---|---|
| 部分基础库 `text` 套 `text` + `wx:for` 不渲染 | 解析层把含数字的文本拆成兄弟节点，模板中 text 分支始终是单个 `<text>` |
| 递归组件在 uni-app 中需显式导入，否则 `usingComponents` 为空 | 原生组件直接在 json 中写 `"formula-node": "./index"` 自引用 |
| 列表没有 `wx:key` 产生告警与复用问题 | 解析器为每个节点与矩阵行分配稳定 `id`，模板全部 `wx:key="id"` |
| `observers` 在不同基础库初始化时机不一致 | `observers` + `attached` 双保险，用 `_lastKey` 去重 |
| 页面样式无法穿透组件（`isolated`） | 继承属性（`color` / `font-size`）走 `:host { inherit }`，并暴露 `color` / `font-size` 属性 |
| 块级容器中标签换行产生空隙 | `formula-view` / `inline-math-text` / `formula-node` 的块级容器内子标签紧贴书写 |
| 超长公式把卡片撑破 | 每行 `.formula-line { overflow-x: auto; white-space: nowrap }`；行内 `.rich-math` 同理 |
| 深色模式下线条颜色不跟随 | 分数线、根号线、上划线、重音都用 `currentColor` / `border-color: currentColor` |
| 异常输入导致栈溢出或整条消失 | 花括号深度上限 64；未知命令保留文本 + `unknown` 标记；空输入返回空结构 |

样式隔离说明：三个组件均为 `styleIsolation: 'isolated'`，WXSS 中不出现 `:deep`、scoped hash 或页面专属 CSS 变量名；`example/` 中演示了页面通过 CSS 变量切浅色 / 深色主题时公式颜色自动跟随。

## 构建与产物

```text
src/ ──tsc(CommonJS, ES2019, declaration)──▶ miniprogram_dist/
  parser/*.ts   → parser/*.js + *.d.ts
  shared/*.ts   → shared/*.js + *.d.ts
  index.ts      → index.js + index.d.ts
src/components/ ──原样复制──▶ miniprogram_dist/components/
miniprogram_dist/ ──复制──▶ example/miniprogram_npm/tessera-latex/
```

- `package.json` 的 `"miniprogram": "miniprogram_dist"` 告诉微信开发者工具「构建 npm」时复制哪个目录；`main` / `types` 指向 `miniprogram_dist/index.js` / `.d.ts` 供 Node 与 TypeScript 使用。
- 组件 JS 通过相对路径 `require('../../index.js')` 与 `require('../../shared/css.js')` 引用内核，构建 npm 后相对位置不变。
- 产物中没有任何 `window` / `document` / Node 内置模块引用，`test/package.test.mjs` 会静态扫描确认。
- `example/miniprogram_npm/tessera-latex/` 是提交进仓库的同步副本，等价于「构建 npm」输出；修改 `src/` 后执行 `npm run build` 即可同步，测试会用文件哈希校验一致性。

## 测试策略

| 测试文件 | 覆盖 |
|---|---|
| `test/parser.test.mjs` | 各类节点解析、间距规则、\bmod / \mid、转义符号、未知命令、深层嵌套容错、`\quad` 分行、id 唯一性 |
| `test/layout.test.mjs` | 宽度估算、关闭折行、中文标点断行、括号内不拆、大运算符断点、分数兜底、缓存引用、数字拆分重编号 |
| `test/inline.test.mjs` | `$...$` 拆分、相邻 / 首尾 / 未闭合 / 空输入 |
| `test/corpus.test.mjs` | 387 条真实语料：340 公式 → 850 行 / 269 条多行；0 异常、0 未知命令、0 空行；多种 `wrapWidth`；768 行内公式；673 段混排无损还原；纯函数确定性 |
| `test/components.test.mjs` | 最小 `Component` 运行时模拟：属性默认值、observers / attached 初始化、key 去重、属性响应更新、缓存共享、样式拼接、组件 json 路径 |
| `test/package.test.mjs` | npm 字段、产物结构、无浏览器 / Node 全局依赖、WXML 标签配对与 9 种节点分支、WXSS `:host`、示例依赖哈希一致、示例页面公式可解析 |

`node --test` 自动发现 `test/*.test.mjs`；`npm test` 的 `pretest` 会先执行构建，保证测的是最新产物。

## 扩展示例：新增一个命令

以新增一个纯符号命令（假设 `\eqqcolon`）为例：在 `src/parser/symbols.ts` 的 `SYMBOL_MAP` 加一行即可，无需改模板。
以 `\binom{n}{k}` 这类带参数命令为例：在 `parser.ts` 的 `parseCommand` 增加分支返回 `{ type: 'frac', numerator, denominator }` 或新增节点类型（同时要改 `types.ts`、`formula-node/index.wxml` / `.wxss` 与节点类型覆盖测试）。步骤详见 [CONTRIBUTING.md](../CONTRIBUTING.md#新增一个-latex-命令)。

## 性能说明

- 解析是 O(输入长度) 的线性扫描 + 递归；折行只对超宽行做分段与二次切分，最坏情况为片段数平方级，但实际公式片段数很小（≤ 数十）。
- 缓存命中时 `parseLatexLines` 为一次 `Map.get`；组件侧再用 `_lastKey` 避免无意义的 `setData`。
- 当前基准（Node v22，桌面 CPU）：340 条块级公式冷解析中位约 17–20 ms（57–60 µs/条）；768 条行内公式约 2.4 ms；673 段混排文本约 3.8–4.2 ms。手机端耗时取决于 JS 引擎，但单条公式微秒级解析远小于一次 `setData` 通信成本。