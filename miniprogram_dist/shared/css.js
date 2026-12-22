"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toCssSize = toCssSize;
/**
 * 字号入参归一化：17 → "17px"，"17" → "17px"，"34rpx" / "1.2em" 原样透传。
 * 空值返回 fallback（可能为空字符串，表示不输出 font-size，交给样式继承）。
 */
function toCssSize(value, fallback) {
    if (value === null || value === undefined || value === '')
        return fallback;
    if (typeof value === 'number') {
        return Number.isFinite(value) ? `${value}px` : fallback;
    }
    const text = String(value).trim();
    if (!text)
        return fallback;
    if (/^-?\d+(\.\d+)?$/.test(text))
        return `${text}px`;
    return text;
}
