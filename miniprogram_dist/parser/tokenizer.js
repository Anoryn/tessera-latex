"use strict";
/**
 * 词法分析：把 LaTeX 源码切成命令 / 字符 / 结构符三类 token。
 * 空白字符直接丢弃（数学模式本就不保留源码空格），间距由排版层按语义补。
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenize = tokenize;
function tokenize(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
        const ch = input[i];
        if (ch === '\\') {
            const next = input[i + 1];
            if (next !== undefined && /[A-Za-z]/.test(next)) {
                let j = i + 1;
                while (j < input.length && /[A-Za-z]/.test(input[j]))
                    j++;
                tokens.push({ kind: 'cmd', value: input.slice(i + 1, j) });
                i = j;
            }
            else if (next === '\\') {
                // \\ 在矩阵 / cases 环境里是行分隔符
                tokens.push({ kind: 'cmd', value: 'rowsep' });
                i += 2;
            }
            else if (next === ',' || next === ';' || next === ':' || next === '!') {
                // 间距命令：\, \; \: \!
                tokens.push({ kind: 'cmd', value: next });
                i += 2;
            }
            else if (next !== undefined) {
                // \{ \} \| \ 等单字符转义命令
                tokens.push({ kind: 'cmd', value: next });
                i += 2;
            }
            else {
                // 末尾悬空的单个反斜杠，忽略
                i += 1;
            }
            continue;
        }
        if ('{}_^&'.includes(ch)) {
            tokens.push({ kind: 'special', value: ch });
            i += 1;
            continue;
        }
        if (/\s/.test(ch)) {
            i += 1;
            continue;
        }
        tokens.push({ kind: 'char', value: ch });
        i += 1;
    }
    return tokens;
}
