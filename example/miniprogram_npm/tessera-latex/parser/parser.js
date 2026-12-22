"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseLatex = parseLatex;
const symbols_1 = require("./symbols");
const tokenizer_1 = require("./tokenizer");
const ids_1 = require("./ids");
function isRelationNode(node) {
    var _a;
    return !!node && node.type === 'text' &&
        (symbols_1.RELATIONS.has((_a = node.text) !== null && _a !== void 0 ? _a : '') || node.spacing === 'relation');
}
function isBinaryNode(node) {
    var _a;
    return !!node && node.type === 'text' &&
        (symbols_1.BINARIES.has((_a = node.text) !== null && _a !== void 0 ? _a : '') || node.spacing === 'binary');
}
/**
 * 给运算符补间距。规则：
 * - 关系符两侧 0.22em，二元运算符两侧 0.16em
 * - 处于行首、左括号后、另一个运算符后的 "-" 视为负号，不补间距
 * - 紧邻括号时只补外侧，避免 "( 1 + 2 )" 这种难看效果
 * - \bmod、\mid 这类以文本形式输出的命令通过 node.spacing 参与同一套规则
 */
function withOperatorSpacing(children) {
    const out = [];
    children.forEach((node, index) => {
        var _a, _b, _c;
        const text = node.type === 'text' ? (_a = node.text) !== null && _a !== void 0 ? _a : '' : '';
        const isRelation = isRelationNode(node);
        const isBinary = isBinaryNode(node);
        if (!isRelation && !isBinary) {
            out.push(node);
            return;
        }
        const prev = out[out.length - 1];
        const next = children[index + 1];
        const prevText = prev && prev.type === 'text' ? (_b = prev.text) !== null && _b !== void 0 ? _b : '' : '';
        const nextText = next && next.type === 'text' ? (_c = next.text) !== null && _c !== void 0 ? _c : '' : '';
        const prevIsBoundary = !prev ||
            prev.type === 'space' ||
            symbols_1.OPENERS.has(prevText) ||
            isRelationNode(prev) ||
            isBinaryNode(prev);
        const nextIsBoundary = !next ||
            next.type === 'space' ||
            symbols_1.CLOSERS.has(nextText) ||
            isRelationNode(next) ||
            isBinaryNode(next);
        const unary = (isBinary && text !== '+') && prevIsBoundary;
        if (unary) {
            out.push(node);
            return;
        }
        const gap = isRelation ? '0.22em' : '0.16em';
        if (!prevIsBoundary)
            out.push({ type: 'space', space: gap });
        out.push(node);
        if (!nextIsBoundary)
            out.push({ type: 'space', space: gap });
    });
    return out;
}
/** 函数名后面要跟一点空隙，避免 \ln a 显示成 "lna" */
function withFunctionSpacing(children) {
    const out = [];
    children.forEach((node, index) => {
        var _a, _b;
        out.push(node);
        if (node.type !== 'text' || !node.roman)
            return;
        if (!symbols_1.FUNCTION_NAMES.has((_a = node.text) !== null && _a !== void 0 ? _a : ''))
            return;
        const next = children[index + 1];
        if (!next)
            return;
        const nextText = next.type === 'text' ? (_b = next.text) !== null && _b !== void 0 ? _b : '' : '';
        const needsGap = next.type === 'frac' ||
            next.type === 'root' ||
            next.type === 'script' ||
            (next.type === 'text' && /[A-Za-zα-ωΑ-Ω]/.test(nextText));
        if (needsGap)
            out.push({ type: 'space', space: '0.14em' });
    });
    return out;
}
function romanize(node) {
    const result = { ...node, italic: false, roman: true };
    if (node.children)
        result.children = node.children.map(romanize);
    if (node.base)
        result.base = romanize(node.base);
    if (node.sup)
        result.sup = romanize(node.sup);
    if (node.sub)
        result.sub = romanize(node.sub);
    if (node.numerator)
        result.numerator = romanize(node.numerator);
    if (node.denominator)
        result.denominator = romanize(node.denominator);
    if (node.radicand)
        result.radicand = romanize(node.radicand);
    if (node.index)
        result.index = romanize(node.index);
    if (node.child)
        result.child = romanize(node.child);
    if (node.rows) {
        result.rows = node.rows.map((row) => ({ ...row, cells: row.cells.map(romanize) }));
    }
    return result;
}
/** 最大嵌套深度：防止异常数据（如深层花括号）耗尽调用栈 */
const MAX_DEPTH = 64;
class LatexParser {
    constructor(input) {
        this.pos = 0;
        /** 当前花括号嵌套深度，由 parseGroup 维护，超限时跳过该组 */
        this.depth = 0;
        this.tokens = (0, tokenizer_1.tokenize)(input);
    }
    parse() {
        return this.parseRow();
    }
    peek() {
        return this.tokens[this.pos];
    }
    next() {
        return this.tokens[this.pos++];
    }
    parseRow() {
        const children = [];
        while (this.pos < this.tokens.length) {
            const token = this.peek();
            if (token.kind === 'special' && (token.value === '}' || token.value === '&'))
                break;
            if (token.kind === 'cmd' && (token.value === 'rowsep' || token.value === 'end'))
                break;
            const atom = this.parseAtom();
            children.push(this.parseScripts(atom));
        }
        return { type: 'row', children: withFunctionSpacing(withOperatorSpacing(children)) };
    }
    parseGroup() {
        var _a, _b;
        const token = this.next();
        if (!token || token.kind !== 'special' || token.value !== '{') {
            if (token)
                this.pos -= 1;
            return this.parseAtom();
        }
        if (this.depth >= MAX_DEPTH) {
            // 超深嵌套：跳过整组内容，避免递归耗尽调用栈
            let level = 1;
            while (this.pos < this.tokens.length && level > 0) {
                const t = this.next();
                if (t.kind === 'special' && t.value === '{')
                    level++;
                else if (t.kind === 'special' && t.value === '}')
                    level--;
            }
            return { type: 'row', children: [] };
        }
        this.depth++;
        const node = this.parseRow();
        this.depth--;
        if (((_a = this.peek()) === null || _a === void 0 ? void 0 : _a.kind) === 'special' && ((_b = this.peek()) === null || _b === void 0 ? void 0 : _b.value) === '}')
            this.next();
        return node;
    }
    /** 解析紧跟在原子后面的 ^ 和 _，顺序无关 */
    parseScripts(base) {
        const scripts = this.consumeScripts();
        if (!scripts.sup && !scripts.sub)
            return base;
        return { type: 'script', base, sup: scripts.sup, sub: scripts.sub };
    }
    consumeScripts() {
        var _a, _b;
        let sup;
        let sub;
        while (this.peek() && (this.peek().value === '^' || this.peek().value === '_')) {
            const token = this.next();
            let target;
            if (((_a = this.peek()) === null || _a === void 0 ? void 0 : _a.kind) === 'special' && ((_b = this.peek()) === null || _b === void 0 ? void 0 : _b.value) === '{') {
                target = this.parseGroup();
            }
            else {
                target = this.parseAtom();
            }
            if (token.value === '^')
                sup = target;
            else
                sub = target;
        }
        return { sup, sub };
    }
    parseAtom() {
        const token = this.next();
        if (!token)
            return { type: 'text', text: '', roman: true };
        if (token.kind === 'cmd')
            return this.parseCommand(token.value);
        if (token.kind === 'special') {
            if (token.value === '{') {
                this.pos -= 1;
                return this.parseGroup();
            }
            // 落单的 } _ ^ &：按字符原样保留，避免吞掉内容
            return { type: 'text', text: token.value, roman: true, italic: false };
        }
        if (/[A-Za-z]/.test(token.value)) {
            return { type: 'text', text: token.value, italic: true, roman: false };
        }
        return { type: 'text', text: token.value, roman: true, italic: false };
    }
    readEnvName() {
        var _a, _b;
        const token = this.next();
        if ((token === null || token === void 0 ? void 0 : token.kind) === 'special' && token.value === '{') {
            let name = '';
            while (this.peek() && !(this.peek().kind === 'special' && this.peek().value === '}')) {
                name += this.next().value;
            }
            if (((_a = this.peek()) === null || _a === void 0 ? void 0 : _a.value) === '}')
                this.next();
            return name;
        }
        return (_b = token === null || token === void 0 ? void 0 : token.value) !== null && _b !== void 0 ? _b : '';
    }
    parseMatrix() {
        var _a;
        const env = this.readEnvName();
        const rawRows = [];
        let currentRow = [this.parseRow()];
        while (this.pos < this.tokens.length) {
            const token = this.peek();
            if (token.kind === 'cmd' && token.value === 'end') {
                this.next();
                this.readEnvName();
                break;
            }
            if (token.kind === 'cmd' && token.value === 'rowsep') {
                this.next();
                rawRows.push(currentRow);
                currentRow = [this.parseRow()];
                continue;
            }
            if (token.kind === 'special' && token.value === '&') {
                this.next();
                currentRow.push(this.parseRow());
                continue;
            }
            break;
        }
        rawRows.push(currentRow);
        return {
            type: 'matrix',
            rows: rawRows.map((cells) => ({ cells })),
            delimiters: (_a = symbols_1.ENV_DELIMITERS[env]) !== null && _a !== void 0 ? _a : ['', '']
        };
    }
    parseCommand(cmd) {
        var _a, _b, _c, _d, _e;
        switch (cmd) {
            case 'frac':
            case 'dfrac':
            case 'tfrac':
            case 'cfrac': {
                const numerator = this.parseGroup();
                const denominator = this.parseGroup();
                return { type: 'frac', numerator, denominator };
            }
            case 'sqrt': {
                let index;
                if (((_a = this.peek()) === null || _a === void 0 ? void 0 : _a.value) === '[') {
                    this.next();
                    const parts = [];
                    while (this.peek() && this.peek().value !== ']') {
                        parts.push(this.parseScripts(this.parseAtom()));
                    }
                    if (((_b = this.peek()) === null || _b === void 0 ? void 0 : _b.value) === ']')
                        this.next();
                    index = { type: 'row', children: parts };
                }
                const radicand = this.parseGroup();
                return { type: 'root', index, radicand };
            }
            case 'begin':
                return this.parseMatrix();
            case 'left':
            case 'right': {
                const token = this.next();
                const raw = (_c = token === null || token === void 0 ? void 0 : token.value) !== null && _c !== void 0 ? _c : '';
                const text = (token === null || token === void 0 ? void 0 : token.kind) === 'cmd' && raw === '|' ? '‖' : ((_d = symbols_1.DELIMITER_MAP[raw]) !== null && _d !== void 0 ? _d : raw);
                return { type: 'text', text, roman: true, italic: false };
            }
            case 'text':
            case 'textrm':
            case 'mathrm':
            case 'operatorname':
            case 'mathbf':
            case 'mathbb':
            case 'mathsf':
                return romanize(this.parseGroup());
            case 'overline':
            case 'bar':
            case 'hat':
            case 'widehat':
            case 'vec':
            case 'tilde':
            case 'widetilde': {
                const child = this.parseGroup();
                const accent = cmd === 'widehat' ? 'hat' : cmd === 'widetilde' ? 'tilde' : cmd;
                return { type: 'accent', accent, child };
            }
            case 'quad':
                return { type: 'space', space: '0.6em' };
            case 'qquad':
                return { type: 'space', space: '1.2em' };
            case ',':
                return { type: 'space', space: '0.18em' };
            case ';':
                return { type: 'space', space: '0.28em' };
            case ':':
                return { type: 'space', space: '0.22em' };
            case '!':
                return { type: 'space', space: '-0.12em' };
            case ' ': {
                // LaTeX 里的 "\ " 显式空格
                return { type: 'space', space: '0.25em' };
            }
            case '{':
            case '}':
            case '_':
            case '&':
                return { type: 'text', text: cmd, roman: true, italic: false };
            case '|':
                return { type: 'text', text: '‖', roman: true, italic: false };
            case 'bmod':
                // 二元运算符 mod：交给排版层补两侧间距
                return { type: 'text', text: 'mod', roman: true, italic: false, spacing: 'binary' };
            case 'mid':
                // 条件竖线：属于关系符，两侧补 0.22em
                return { type: 'text', text: '|', roman: true, italic: false, spacing: 'relation' };
            case 'rowsep':
                return { type: 'text', text: '', roman: true };
            case 'end':
                return { type: 'text', text: '', roman: true };
            default:
                break;
        }
        if (symbols_1.BIGOP_COMMANDS.has(cmd)) {
            const scripts = this.consumeScripts();
            const op = (_e = symbols_1.SYMBOL_MAP[cmd]) !== null && _e !== void 0 ? _e : cmd;
            return {
                type: 'bigop',
                op,
                sup: scripts.sup,
                sub: scripts.sub,
                limitPosition: symbols_1.INTEGRAL_COMMANDS.has(cmd) ? 'right' : 'stack',
                large: symbols_1.LARGE_OPS.has(op)
            };
        }
        if (symbols_1.SYMBOL_MAP[cmd] !== undefined) {
            return {
                type: 'text',
                text: symbols_1.SYMBOL_MAP[cmd],
                roman: symbols_1.ROMAN_COMMANDS.has(cmd),
                italic: !symbols_1.ROMAN_COMMANDS.has(cmd)
            };
        }
        // 未知命令：保留名称，避免整条公式解析失败；unknown 标记便于诊断与回归测试
        return { type: 'text', text: cmd, italic: true, roman: false, unknown: true };
    }
}
/**
 * 把 LaTeX 源码解析成可渲染节点树。
 * 空输入返回空 row；所有返回节点都带渲染用 id。
 */
function parseLatex(input) {
    if (!input)
        return { type: 'row', children: [], id: 1 };
    const root = new LatexParser(input).parse();
    (0, ids_1.assignIds)(root);
    return root;
}
