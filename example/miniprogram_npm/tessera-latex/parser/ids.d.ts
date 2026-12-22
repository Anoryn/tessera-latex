import type { FormulaNode } from './types';
/**
 * 为节点树分配渲染 key（1..n，前序遍历）。
 * 每次 parseLatex / parseLatexLines 结束前调用，保证同一次结果内 id 唯一，
 * 供原生组件 WXML 的 wx:key="id" 使用。
 */
export declare function assignIds(root: FormulaNode): void;
