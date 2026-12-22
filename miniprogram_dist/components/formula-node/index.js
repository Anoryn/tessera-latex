/**
 * formula-node · 底层递归节点组件
 *
 * 接收 parseLatex / parseLatexLines 产出的 FormulaNode，按 node.type 分派到对应分支。
 * 组件在 json 里引用自身完成递归，因此不需要为每种节点单独写组件。
 * 业务方通常不直接使用本组件：请优先用 <formula-view> 或 <inline-math-text>。
 */
Component({
  options: {
    styleIsolation: 'isolated'
  },
  properties: {
    /** FormulaNode；传 null 时不渲染任何内容 */
    node: {
      type: Object,
      value: null
    }
  }
})