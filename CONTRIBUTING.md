# 贡献指南

感谢愿意改进 Tessera。提 issue 或 PR 前请先看下面几件事。

## 开发环境

- Node.js ≥ 18（开发与测试使用 Node 22）
- 微信开发者工具（可选，用于预览 `example/`）
- 无运行时依赖；唯一开发依赖是 `typescript`

```bash
npm install
npm run build       # tsc → miniprogram_dist/，复制组件，同步 example/miniprogram_npm/
npm run typecheck   # tsc --noEmit
npm test            # 自动先 build，再跑全部 node --test
npm run bench       # 真实语料上的解析 / 排版基准
```

## 目录约定

| 路径 | 作用 |
|---|---|
| `src/parser/` | 纯 TypeScript 解析 / 排版内核，不得引用 DOM、Node API 或小程序 API |
| `src/components/` | 原生组件源码（`index.js / json / wxml / wxss`），由构建脚本原样复制到 `miniprogram_dist/` |
| `src/shared/css.ts` | 字号字符串归一化等共享小工具 |
| `miniprogram_dist/` | 构建产物（提交进仓库，供 GitHub 直接引用与示例预览）；不要手改 |
| `example/` | 原生小程序示例；`example/miniprogram_npm/tessera-latex/` 由构建脚本同步，不要手改 |
| `test/fixtures/corpus.json` | 来自 Compendium 的 387 条真实语料夹具；维护者可用 `npm run corpus -- --data <Compendium 的 src/pkg-content/data/knowledge>` 重新生成 |
| `scripts/` | 构建、语料抽取、基准测试脚本 |

## 修改原则

1. **内核保持纯函数**：`parseLatex` / `parseLatexLines` / `parseInlineMath` 只依赖入参，不读写全局状态（解析缓存除外）。不要引入 `window`、`document`、`process`、`fs`。
2. **不要给运行时加依赖**：`package.json` 不出现 `dependencies`，测试会检查。
3. **样式隔离**：组件 WXSS 不依赖页面 class / CSS 变量名；颜色与字号通过继承与 `color` / `font-size` 属性控制。
4. **兼容基础库 2.6.1+**：使用 `Component` + `observers`；不使用 Skyline 专属特性、`virtualHost` 或仅高版本才有的语法。
5. **注释写「为什么」**：涉及折行、字号、微信渲染兼容性的取舍请在源码里保留说明，避免后来者「优化」回去。
6. **改解析行为必须过语料**：`npm test` 会跑 387 条真实语料并断言未知命令为 0。新增符号映射时，同时补 `test/parser.test.mjs` 的单元测试。

## 新增一个 LaTeX 命令

1. 在 `src/parser/symbols.ts` 的 `SYMBOL_MAP` 增加映射；函数名类命令加入 `ROMAN_COMMANDS`；
   大型运算符加入 `BIGOP_COMMANDS` 并在 `LARGE_OPS` 登记显示字形。
2. 需要参数的命令（分数、根号、重音、环境等）在 `src/parser/parser.ts` 的 `parseCommand` 增加分支。
3. 需要参与自动间距但没有 Unicode 形态的命令（类似 `\bmod`、`\mid`），返回文本节点时带 `spacing: 'binary' | 'relation'`。
4. 补充 `test/parser.test.mjs` 用例，并同步更新 `docs/supported-latex.md`。
5. 运行 `npm test`；如命令在真实语料里出现，确认 `unknown` 计数仍为 0。

## 提交与 PR

- 提交信息建议使用 Conventional Commits 前缀：`feat:` / `fix:` / `docs:` / `test:` / `chore:` / `refactor:`，说明「改了什么、为什么」。
- 一个 PR 只做一件事；行为变化请更新 `CHANGELOG.md` 的 Unreleased 部分。
- PR 描述里附上 `npm test` 结果；涉及渲染的改动用 `example/` 在微信开发者工具里截图对比。
- 不要提交 `node_modules/`、`*.tgz`、`example/project.private.config.json`（已在 `.gitignore`）。

## 报告问题

提 issue 时请附：

- 出问题的 LaTeX 源码（原样，不要转义后再贴）
- 期望效果与实际效果（截图更好）
- 基础库版本、机型、组件属性（`font-size` / `wrap-width` / 自定义样式）
- 如果是解析 / 排版问题，可先运行：

```js
const { parseLatexLines } = require('./miniprogram_dist/index.js')
console.log(JSON.stringify(parseLatexLines('你的公式'), null, 2))
```

## 许可证

提交贡献即表示你同意以 [MIT License](./LICENSE) 发布你的贡献。