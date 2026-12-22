/**
 * 字号入参归一化：17 → "17px"，"17" → "17px"，"34rpx" / "1.2em" 原样透传。
 * 空值返回 fallback（可能为空字符串，表示不输出 font-size，交给样式继承）。
 */
export declare function toCssSize(value: unknown, fallback: string): string;
