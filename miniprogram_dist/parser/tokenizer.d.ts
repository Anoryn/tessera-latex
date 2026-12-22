/**
 * 词法分析：把 LaTeX 源码切成命令 / 字符 / 结构符三类 token。
 * 空白字符直接丢弃（数学模式本就不保留源码空格），间距由排版层按语义补。
 */
export interface Token {
    kind: 'cmd' | 'char' | 'special';
    value: string;
}
export declare function tokenize(input: string): Token[];
