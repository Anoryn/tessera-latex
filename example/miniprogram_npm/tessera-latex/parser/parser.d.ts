/**
 * LaTeX 子集 → 节点树。
 *
 * 目标是微信小程序移动端公式展示：把常用数学表达式解析成结构化节点，
 * 由原生组件（formula-node）用 view / text 渲染，不依赖 CDN、DOM、图片服务或付费组件。
 *
 * 支持：分数、上下标、根号、积分/求和/极限、矩阵、希腊字母、常用运算符、
 * 文本/罗马体、括号与间距。
 */
import type { FormulaNode } from './types';
/**
 * 把 LaTeX 源码解析成可渲染节点树。
 * 空输入返回空 row；所有返回节点都带渲染用 id。
 */
export declare function parseLatex(input: string | null | undefined): FormulaNode;
