/**
 * LaTeX 子集支持的符号表与排版常量。
 * 所有映射都是纯数据，渲染端（WXML/WXSS）不直接依赖本文件。
 */
/** 命令 → Unicode 符号（希腊字母、运算符、关系符、函数名等） */
export declare const SYMBOL_MAP: Record<string, string>;
/** 以正体渲染的命令（函数名等） */
export declare const ROMAN_COMMANDS: Set<string>;
/**
 * 大型运算符命令：上下限贴附在符号上。
 * 积分类（int*）上下限排在右侧，其余（sum / prod / lim / max …）上下堆叠。
 */
export declare const BIGOP_COMMANDS: Set<string>;
/** 积分族：上下限排在符号右侧（与 amsmath 中 \int、\iint 等的默认行为一致） */
export declare const INTEGRAL_COMMANDS: Set<string>;
/** WXSS 里放大到 1.55em 的运算符字形 */
export declare const LARGE_OPS: Set<string>;
/** 矩阵 / 分段函数等环境对应的左右定界符 */
export declare const ENV_DELIMITERS: Record<string, [string, string]>;
/** \left / \right 后跟的定界符映射 */
export declare const DELIMITER_MAP: Record<string, string>;
/** 关系符、二元运算符：渲染时自动补间距，避免 x=1 挤在一起 */
export declare const RELATIONS: Set<string>;
export declare const BINARIES: Set<string>;
export declare const OPENERS: Set<string>;
export declare const CLOSERS: Set<string>;
/** 函数名后面要跟一点空隙，避免 \ln a 显示成 "lna" */
export declare const FUNCTION_NAMES: Set<string>;
