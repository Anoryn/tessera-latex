/**
 * 排版层：在节点树之上做「按宽度折行」与「\quad 语义分行」。
 *
 * 解析（parser.ts）只关心语法结构；「一行放不下怎么办」属于展示问题，集中在这里：
 * - \quad / \qquad 是数据层的语义分行（多等式上下排）
 * - 单行超过 wrapWidth（按 em 估算）时，只在括号外的标点 / 大运算符前断开
 * - 中文只在标点处断开，绝不在汉字之间断
 * - 分数是最后的退路；单个片段仍超宽时保持完整，由渲染层横向滚动兜底
 */
import type { FormulaNode, ParseLatexLinesOptions } from './types';
/**
 * 公式单行最大视觉宽度（单位 em）。详情页公式区可用宽度约 300px / 20px = 15em，
 * 预留 1em 安全边距；超过宽度的行在数据层 \quad 分行之后自动折行。
 */
export declare const FORMULA_LINE_WIDTH_EM = 14;
/**
 * 估算节点渲染宽度（em），仅用于折行决策。
 * 不追求像素级精确：宁可略保守，也不能让长公式在卡片里被裁掉。
 */
export declare function measureNodeWidth(node: FormulaNode | undefined): number;
/** 清空解析缓存（测试 / 基准测试用；业务代码通常不需要调用） */
export declare function clearParseCache(): void;
/**
 * 解析公式并按宽度折成若干行。
 * 返回的每个元素都是一行（row 节点），可直接交给 `<formula-node node="{{line}}" />`。
 */
export declare function parseLatexLines(input: string | null | undefined, options?: ParseLatexLinesOptions): FormulaNode[];
