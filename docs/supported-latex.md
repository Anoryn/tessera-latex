# 支持的 LaTeX 语法

Tessera 实现的是**数学模式常用子集**，渲染目标是小程序原生 `view` / `text`。
语法与效果以 Compendium 387 条真实内容中实际使用的写法为准，并补充了同类型的常用命令。

> 遇到未知命令时不会抛异常：该命令名会保留为斜体文本节点并带上 `unknown: true` 标记，便于诊断。

## 结构命令

| 写法 | 说明 |
|---|---|
| `\frac{分子}{分母}` | 分数；`\dfrac`、`\tfrac`、`\cfrac` 等价 |
| `x_i` · `x^2` · `x_i^2` · `x^{n+1}` | 上下标，顺序无关，可同时存在；上下标字号 0.72em |
| `\sqrt{x}` · `\sqrt[3]{x}` · `\sqrt[n]{\frac{a}{b}}` | 平方根 / n 次根（根指数 0.68em，√ 字形 1.35em） |
| `\overline{AB}` · `\bar{x}` | 上划线（顶部 1px 描边） |
| `\hat{x}` · `\widehat{xy}` | 尖帽 `^`（二者等价） |
| `\vec{v}` | 向量箭头 `→` |
| `\tilde{x}` · `\widetilde{xy}` | 波浪线 `~`（二者等价） |
| `\begin{环境} … \end{环境}` | 矩阵 / 分段函数，`&` 分列、`\\` 分行 |

## 大运算符

上下限写在命令后面即可：`\sum_{i=1}^{n}`、`\int_0^1`、`\lim_{x \to 0}`。
积分族（`\int`、`\iint`、`\iiint`、`\oint`）上下限排在符号**右侧**，其余上下**堆叠**；`\lim`、`\max` 等算子保持 1em 字号。

| 命令 | 符号 | 上下限位置 | 主符号字号 |
|---|---|---|---|
| `\sum` | ∑ | 上下堆叠（`f-bigop`） | 1.55em |
| `\prod` | ∏ | 上下堆叠（`f-bigop`） | 1.55em |
| `\coprod` | ∐ | 上下堆叠（`f-bigop`） | 1.55em |
| `\int` | ∫ | 右侧（`f-bigop-right`） | 1.55em |
| `\iint` | ∬ | 右侧（`f-bigop-right`） | 1.55em |
| `\iiint` | ∭ | 右侧（`f-bigop-right`） | 1.55em |
| `\oint` | ∮ | 右侧（`f-bigop-right`） | 1.55em |
| `\lim` | lim | 上下堆叠（`f-bigop`） | 1em |
| `\limsup` | limsup | 上下堆叠（`f-bigop`） | 1em |
| `\liminf` | liminf | 上下堆叠（`f-bigop`） | 1em |
| `\max` | max | 上下堆叠（`f-bigop`） | 1em |
| `\min` | min | 上下堆叠（`f-bigop`） | 1em |
| `\sup` | sup | 上下堆叠（`f-bigop`） | 1em |
| `\inf` | inf | 上下堆叠（`f-bigop`） | 1em |
| `\bigcup` | ⋃ | 上下堆叠（`f-bigop`） | 1.55em |
| `\bigcap` | ⋂ | 上下堆叠（`f-bigop`） | 1.55em |
| `\bigoplus` | ⊕ | 上下堆叠（`f-bigop`） | 1.55em |
| `\bigotimes` | ⊗ | 上下堆叠（`f-bigop`） | 1.55em |

## 矩阵与环境

```latex
\begin{pmatrix} a & b \\ c & d \end{pmatrix}
\begin{cases} x^2, & x \ge 0 \\ -x, & x < 0 \end{cases}
```

| 环境 | 左右定界符 | 说明 |
|---|---|---|
| `matrix` | 无 | 纯网格 |
| `pmatrix` | `( ` ` )` | 圆括号矩阵 |
| `bmatrix` | `[ ` ` ]` | 方括号矩阵 |
| `Bmatrix` | `{ ` ` }` | 花括号矩阵 |
| `vmatrix` | 单竖线 | 行列式（`&#124;` 包夹） |
| `Vmatrix` | `‖ ` ` ‖` | 双竖线行列式 |
| `cases` | `{ ` 与空 | 分段函数 / 分类讨论 |

- 定界符固定 1.55em、字重 300；列间距由单元格左右 8px padding 提供。
- 未知环境按无定界符矩阵渲染，不报错。

## 文本、字体与定界符

| 写法 | 效果 |
|---|---|
| `\text{中文}` · `\textrm{}` · `\mathrm{d}` · `\operatorname{rank}` · `\mathbf{v}` · `\mathbb{R}` · `\mathsf{AB}` | 统一转为正体（不切换粗体 / 黑板体字形），中文保持中文 |
| `\left( … \right)` · `\left[ … \right]` · `\left\{ … \right\}` · `\left. … \right\|_{a}^{b}` | 手动定界符；`\left.` 与 `\right.` 不显示字符，`\right\|` 可带上下标（代入求值竖线） |
| `\{ … \}` · `\|` · `\langle … \rangle` | 直接书写的花括号 / 双竖线 / 尖括号，按正体渲染 |

## 间距与换行

| 写法 | 宽度 / 作用 |
|---|---|
| `\quad` · `\qquad` | 0.6em / 1.2em；在块级公式（`parseLatexLines`）中作为**语义换行**，行尾分隔逗号自动去掉 |
| `\,` · `\;` · `\:` · `\!` · `\ ` | 0.18em / 0.28em / 0.22em / -0.12em / 0.25em |
| 关系符（`=` `\le` `\to` …） | 两侧自动补 0.22em（幂等：紧邻括号或另一个运算符时只补外侧） |
| 二元运算符（`+` `-` `\times` `\cdot` …） | 两侧自动补 0.16em；行首 / 左括号后 / 运算符后的 `-` 视为一元负号，不补 |
| `\bmod` | 输出正体 `mod`，按二元运算符补 0.16em |
| `\mid` | 输出正体竖线，按关系符补 0.22em |
| 函数名后接字母 / 分数 / 根号 / 上下标 | 自动补 0.14em（`\sin x`、`\ln \frac{1}{2}`） |
| 源码中的空格与换行 | 数学模式下忽略，间距全部由语义决定 |

> `\quad` 只有在**顶层**才分行；分数、根号、矩阵、`\text{}` 内部的 `\quad` 仍按 0.6em 间距渲染。

## 符号速查

### 希腊字母（小写）

`\alpha` α · `\beta` β · `\gamma` γ · `\delta` δ · `\epsilon` ϵ · `\varepsilon` ε · `\zeta` ζ · `\eta` η · `\theta` θ · `\vartheta` ϑ · `\iota` ι · `\kappa` κ · `\lambda` λ · `\mu` μ · `\nu` ν · `\xi` ξ · `\pi` π · `\varpi` ϖ · `\rho` ρ · `\sigma` σ · `\tau` τ · `\upsilon` υ · `\phi` ϕ · `\varphi` φ · `\chi` χ · `\psi` ψ · `\omega` ω

### 希腊字母（大写）

`\Gamma` Γ · `\Delta` Δ · `\Theta` Θ · `\Lambda` Λ · `\Xi` Ξ · `\Pi` Π · `\Sigma` Σ · `\Upsilon` Υ · `\Phi` Φ · `\Psi` Ψ · `\Omega` Ω

### 常量与运算符

`\infty` ∞ · `\partial` ∂ · `\nabla` ∇ · `\pm` ± · `\mp` ∓ · `\times` × · `\div` ÷ · `\cdot` · · `\ast` ∗ · `\star` ⋆ · `\circ` ∘ · `\bullet` •

### 关系符与箭头

`\le` ≤ · `\leq` ≤ · `\ge` ≥ · `\geq` ≥ · `\neq` ≠ · `\ne` ≠ · `\approx` ≈ · `\sim` ∼ · `\simeq` ≃ · `\cong` ≅ · `\equiv` ≡ · `\propto` ∝ · `\doteq` ≐ · `\to` → · `\rightarrow` → · `\leftarrow` ← · `\gets` ← · `\leftrightarrow` ↔ · `\Rightarrow` ⇒ · `\Leftarrow` ⇐ · `\Leftrightarrow` ⇔ · `\mapsto` ↦

### 集合与逻辑

`\in` ∈ · `\notin` ∉ · `\ni` ∋ · `\subset` ⊂ · `\subseteq` ⊆ · `\supset` ⊃ · `\supseteq` ⊇ · `\cup` ∪ · `\cap` ∩ · `\emptyset` ∅ · `\varnothing` ∅ · `\forall` ∀ · `\exists` ∃ · `\nexists` ∄ · `\neg` ¬ · `\land` ∧ · `\lor` ∨

### 大运算符字形

`\sum` ∑ · `\prod` ∏ · `\coprod` ∐ · `\int` ∫ · `\iint` ∬ · `\iiint` ∭ · `\oint` ∮ · `\bigoplus` ⊕ · `\bigotimes` ⊗ · `\bigcup` ⋃ · `\bigcap` ⋂

### 几何、标点与杂项

`\angle` ∠ · `\triangle` △ · `\perp` ⊥ · `\parallel` ∥ · `\therefore` ∴ · `\because` ∵ · `\degree` ° · `\prime` ′ · `\ell` ℓ · `\hbar` ℏ · `\ldots` … · `\cdots` ⋯ · `\vdots` ⋮ · `\ddots` ⋱ · `\dots` …

### 直接书写的定界符

`\langle` ⟨ · `\rangle` ⟩ · `\lvert` &#124; · `\rvert` &#124; · `\vert` &#124; · `\lVert` ‖ · `\rVert` ‖ · `\colon` :

### 函数名与罗马体算子

`\sin` sin · `\cos` cos · `\tan` tan · `\cot` cot · `\sec` sec · `\csc` csc · `\arcsin` arcsin · `\arccos` arccos · `\arctan` arctan · `\sinh` sinh · `\cosh` cosh · `\tanh` tanh · `\ln` ln · `\log` log · `\lg` lg · `\exp` exp · `\lim` lim · `\max` max · `\min` min · `\sup` sup · `\inf` inf · `\limsup` limsup · `\liminf` liminf · `\det` det · `\dim` dim · `\ker` ker · `\deg` deg · `\gcd` gcd · `\mod` mod · `\arg` arg · `\Re` Re · `\Im` Im

## 语料覆盖（Compendium · 387 条内容）

夹具 `test/fixtures/corpus.json` 中实际出现 80 个命令（含控制符号），全部有对应实现，回归测试断言未知命令节点为 0：

```text
\   \,  \;  \Delta  \Lambda  \Leftrightarrow  \Phi  \Rightarrow  \\  \alpha  \approx  \arccos  \arcsin  \arctan  \bar  \begin  \beta  \bmod  \cdot  \cdots  \cos  \cot  \csc  \delta  \dots  \end  \eta  \exists  \forall  \frac  \gamma  \ge  \geq  \iint  \in  \infty  \int  \kappa  \lambda  \le  \left  \lim  \ln  \log  \mathrm  \max  \mid  \min  \mp  \ne  \neq  \operatorname  \partial  \pi  \pm  \prime  \prod  \psi  \quad  \rho  \right  \sec  \sigma  \sim  \simeq  \sin  \sqrt  \sum  \tan  \text  \theta  \times  \to  \varepsilon  \varphi  \vdots  \xi  \{  \|  \}
```

## 不支持与降级

- 宏定义、`\newcommand`、`\def`、自定义环境；
- `align` / `aligned` / `gather` / `array` 等对齐环境；
- 颜色、字号、`\displaystyle` / `\textstyle`；
- `\left` / `\right` 不随内容自适应高度；
- `\begin{…}` 与 `\end{…}` 不支持嵌套环境（内层命令会按普通命令解析）；
- 行内混排只识别单 `$...$`，不处理 `\$` 转义与 `$$...$$`。

以上写法不会让组件崩溃；未知命令以文本形式保留并标记 `unknown`，方便在测试 / 开发阶段发现。
