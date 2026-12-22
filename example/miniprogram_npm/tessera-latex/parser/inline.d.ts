import type { InlineMathPart } from './types';
/**
 * 行内混排：把 $...$ 之间的内容按公式解析，其余保留为普通文字。
 * 用于「模板步骤 / 适用条件 / 补充说明 / 对照表」这类中文里夹着公式的段落，
 * 避免把 e^{v ln u} 原样显示成一行乱码。
 *
 * 规则与 Compendium 线上行为保持一致：只识别单美元符配对，不处理 \$ 转义；
 * 未闭合的单个 $ 原样留在文本里。
 */
export declare function parseInlineMath(source: string | null | undefined): InlineMathPart[];
