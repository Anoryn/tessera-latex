# Changelog

本项目遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## 1.0.0 — 2026-12-22

首个公开发布版本：从 **Compendium**（考研知识库微信小程序）抽离自建 LaTeX 渲染器，整理为可独立安装的 npm 组件包 `tessera-latex`。

### 新增

- **三个原生小程序组件**（纯 WXML / WXSS，零运行时依赖）：
  - `formula-view`：块级公式，支持 `\quad` 语义分行与按 `wrap-width` 自动折行；
  - `inline-math-text`：`$...$` 行内公式与中文混排；
  - `formula-node`：底层递归节点渲染器，按 `node.type` 分派到 9 种节点分支。
- **TypeScript 解析 / 排版内核**：`parseLatex`、`parseLatexLines`、`parseInlineMath`、`measureNodeWidth`、`clearParseCache`、`FORMULA_LINE_WIDTH_EM`，附完整 `.d.ts` 类型声明。
- **真实语料回归**：从 Compendium 的 49 个知识 JSON（387 条内容）抽取 340 条块级公式、768 条行内公式（1219 处）、673 段混排文本作为夹具；测试断言 0 异常、0 未知命令、0 空行。
- **工程化配套**：`scripts/build.mjs` 一键构建并同步示例依赖、`scripts/benchmark.mjs` 基准测试、`scripts/extract-corpus.mjs` 语料抽取脚本、可直接用微信开发者工具打开的 `example/` 示例小程序、67 项 `node --test` 测试。
- **主题能力**：组件默认 `color: inherit` / `font-size: inherit`，深色模式跟随页面；另提供 `color`、`font-size` 属性显式覆盖。

### 相比 Compendium 内部版本的修复与增强

- 补齐语料中实际出现、但此前会落到「未知命令」兜底的命令：`\bmod`、`\mid`、`\{`、`\}`、`\|`、`\ `（显式空格）；另补充 `\langle` `\rangle` `\lvert` `\rvert` `\vert` `\lVert` `\rVert` `\colon` `\cfrac` `\widehat` `\widetilde` 等常用映射。
- `\bmod`、`\mid` 接入运算符间距规则：`a \bmod p` 渲染为两侧留白的 `a mod p`，`a \mid b` 渲染为关系符间距的 `a | b`，不再显示成斜体的 `bmod` / `mid` 或与相邻字符粘连。
- 修复数字段 `sans` 标记不生效的问题：此前单个数字字符节点从未被标记，现在所有数字节点都使用无衬线正体，避免斜体衬线里 `O` / `0` 难分辨。
- 解析结果新增稳定渲染 `id`（跨全部折行结果唯一）与矩阵行对象 `{ id, cells }`，供 WXML `wx:key` 使用，避免列表复用错位与开发者工具警告。
- 组件由 uni-app 编译产物改为原生 `Component` 实现：`observers` 响应属性变化，`attached` 兜底初始化，相同入参通过 key 去重避免重复 `setData`。
- 解析结果缓存（上限 2000 条）按 `wrapWidth|input` 键复用；同屏多个相同公式不重复解析。

### 已知限制

- 仅覆盖常用 LaTeX 子集，不是完整 TeX 实现；`\left` / `\right` 不随内容自适应高度，定界符固定 1.55em。
- 不支持宏定义、`\newcommand`、`align` 等对齐环境、颜色命令与交互（选中 / 缩放 / 复制源码）。
- 行内只识别单 `$...$`，不处理 `\$` 转义与 `$$...$$` 展示公式。
- 超过 `wrap-width` 且没有合法断点的片段保持整行，由渲染层横向滚动兜底。