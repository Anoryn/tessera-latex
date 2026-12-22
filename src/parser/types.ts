/**
 * Tessera 渲染内核的公共类型。
 *
 * 解析结果是一棵纯 JSON 的节点树（FormulaNode），不依赖任何 DOM / Vue / 小程序 API，
 * 因此同一份节点树既能直接喂给原生组件 `<formula-node node="{{...}}" />`，
 * 也能在 Node 里做单元测试、宽度估算或二次加工。
 */

export type FormulaNodeType =
  | 'row'
  | 'text'
  | 'frac'
  | 'script'
  | 'root'
  | 'bigop'
  | 'matrix'
  | 'accent'
  | 'space'

/** 提示排版层在节点两侧补运算符间距，用于 \bmod、\mid 这类没有对应 Unicode 形态的命令 */
export type OperatorSpacing = 'relation' | 'binary'

/** 矩阵的一行。对象包裹是为了给 WXML 的 wx:for 一个稳定的 wx:key */
export interface FormulaMatrixRow {
  /** 同一次解析结果内唯一 */
  id?: number
  cells: FormulaNode[]
}

export interface FormulaNode {
  type: FormulaNodeType
  /**
   * 渲染用稳定 key（同一次解析结果内唯一）。
   * 解析器会为每个节点编号，供组件 WXML 的 wx:key="id" 使用，避免列表复用错位与警告。
   */
  id?: number
  // ---- text ----
  text?: string
  /** 斜体（变量、希腊字母）：衬线斜体 */
  italic?: boolean
  /** 正体（数字、运算符、函数名、\text{} 内容）：无衬线正体 */
  roman?: boolean
  /** 数字段：数字用无衬线正体渲染，斜体衬线里 O/0 难以区分 */
  sans?: boolean
  /** 由 \bmod、\mid 等命令生成的文本节点，排版层据此补运算符间距 */
  spacing?: OperatorSpacing
  /** 未知命令的兜底文本节点（保留命令名，避免整条公式解析失败），用于诊断与测试 */
  unknown?: boolean
  // ---- 容器 ----
  children?: FormulaNode[]
  // ---- frac ----
  numerator?: FormulaNode
  denominator?: FormulaNode
  // ---- script ----
  base?: FormulaNode
  sup?: FormulaNode
  sub?: FormulaNode
  // ---- root ----
  radicand?: FormulaNode
  index?: FormulaNode
  // ---- bigop ----
  op?: string
  limitPosition?: 'stack' | 'right'
  /** 大型运算符（∑ ∏ ∫ …）：WXSS 中放大到 1.55em */
  large?: boolean
  // ---- matrix ----
  rows?: FormulaMatrixRow[]
  delimiters?: [string, string]
  // ---- accent ----
  accent?: string
  child?: FormulaNode
  // ---- space ----
  space?: string
}

export interface ParseLatexLinesOptions {
  /**
   * 单行最大宽度（单位 em，按字形估算）。
   * 默认 14em，适配常见详情页公式卡片；传 0 关闭自动折行。
   */
  wrapWidth?: number
}

/** parseInlineMath 的输出片段 */
export type InlineMathPart =
  | { id: number; type: 'text'; text: string }
  | { id: number; type: 'math'; latex: string; node: FormulaNode }