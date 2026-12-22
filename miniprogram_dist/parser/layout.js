"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FORMULA_LINE_WIDTH_EM = void 0;
exports.measureNodeWidth = measureNodeWidth;
exports.clearParseCache = clearParseCache;
exports.parseLatexLines = parseLatexLines;
const parser_1 = require("./parser");
const ids_1 = require("./ids");
/**
 * 公式单行最大视觉宽度（单位 em）。详情页公式区可用宽度约 300px / 20px = 15em，
 * 预留 1em 安全边距；超过宽度的行在数据层 \quad 分行之后自动折行。
 */
exports.FORMULA_LINE_WIDTH_EM = 14;
/** 宽度估算与折行常量：只在括号外的关系符/标点边界断开，保持表达式完整 */
const WRAP_RELATIONS = new Set([
    '=', '≤', '≥', '≠', '≈', '∼', '≃', '≅', '≡', '∝', '⇔', '⇒', '→', '←', '↔', '⊂', '⊆', '∈', '∉'
]);
const WRAP_PUNCT = new Set([',', ';', '，', '；', '。', '：', '、', ':']);
/** 不允许出现在折行行首的符号：关系符、标点、运算符与开括号 */
const WRAP_NO_START = new Set([
    ...WRAP_RELATIONS, '<', '>', ...WRAP_PUNCT, '+', '-', '−', '×', '·', '(', '[', '{'
]);
const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const GREEK_RE = /[\u0370-\u03ff]/;
function charWidth(ch) {
    if (CJK_RE.test(ch))
        return 1;
    if (GREEK_RE.test(ch))
        return /[Α-Ω]/.test(ch) ? 0.72 : 0.62;
    if (/[A-Z]/.test(ch))
        return 0.7;
    if (/[a-z]/.test(ch))
        return 0.53;
    if (/\d/.test(ch))
        return 0.53;
    if ('()[]|'.includes(ch))
        return 0.38;
    if (',;:'.includes(ch))
        return 0.28;
    if (".'′".includes(ch))
        return 0.3;
    if ('+-=<>'.includes(ch))
        return 0.68;
    if ('⇔⇒→←↔≤≥≠≈∈∉⊂⊆∪∩∀∃∝∼≃'.includes(ch))
        return 0.85;
    if ('∫∑∏∬∭√'.includes(ch))
        return 0.9;
    return 0.6;
}
/**
 * 估算节点渲染宽度（em），仅用于折行决策。
 * 不追求像素级精确：宁可略保守，也不能让长公式在卡片里被裁掉。
 */
function measureNodeWidth(node) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    if (!node)
        return 0;
    switch (node.type) {
        case 'row':
            return ((_a = node.children) !== null && _a !== void 0 ? _a : []).reduce((sum, child) => sum + measureNodeWidth(child), 0);
        case 'text': {
            let width = 0;
            for (const ch of (_b = node.text) !== null && _b !== void 0 ? _b : '')
                width += charWidth(ch);
            return width;
        }
        case 'space':
            return Number.parseFloat((_c = node.space) !== null && _c !== void 0 ? _c : '0') || 0;
        case 'frac':
            return Math.max(measureNodeWidth(node.numerator), measureNodeWidth(node.denominator)) + 0.6;
        case 'script':
            return measureNodeWidth(node.base) +
                Math.max(measureNodeWidth(node.sup), measureNodeWidth(node.sub)) * 0.72 + 0.12;
        case 'root':
            return (node.index ? measureNodeWidth(node.index) * 0.68 + 0.05 : 0) +
                1.1 + measureNodeWidth(node.radicand) + 0.2;
        case 'bigop': {
            const op = [...((_d = node.op) !== null && _d !== void 0 ? _d : '')].reduce((sum, ch) => sum + charWidth(ch), 0) *
                (((_f = (_e = node.op) === null || _e === void 0 ? void 0 : _e.length) !== null && _f !== void 0 ? _f : 0) > 1 ? 1 : 1.3);
            const limits = Math.max(measureNodeWidth(node.sup), measureNodeWidth(node.sub)) * 0.72;
            return node.limitPosition === 'right' ? op + limits + 0.15 : Math.max(op, limits) + 0.15;
        }
        case 'matrix': {
            const rows = (_g = node.rows) !== null && _g !== void 0 ? _g : [];
            const delimiters = ((_h = node.delimiters) !== null && _h !== void 0 ? _h : []).reduce((sum, d) => sum + (d ? 0.4 : 0), 0);
            const rowWidth = (row) => ('cells' in row ? row.cells : row).reduce((sum, cell) => sum + measureNodeWidth(cell) + 0.8, 0);
            return Math.max(0, ...rows.map(rowWidth)) + delimiters;
        }
        case 'accent':
            return measureNodeWidth(node.child) +
                (node.accent === 'overline' || node.accent === 'bar' ? 0.2 : 0.4);
        default:
            return 0;
    }
}
const sumWidth = (nodes) => nodes.reduce((sum, node) => sum + measureNodeWidth(node), 0);
/** \text{...} 与普通分组解析成嵌套 row，折行前展平，才能在中文字之间切断 */
function flattenRow(nodes) {
    return nodes.flatMap((node) => { var _a; return (node.type === 'row' ? flattenRow((_a = node.children) !== null && _a !== void 0 ? _a : []) : [node]); });
}
function delimiterOf(node) {
    var _a;
    if (!node)
        return '';
    if (node.type === 'text')
        return (_a = node.text) !== null && _a !== void 0 ? _a : '';
    if (node.type === 'script')
        return delimiterOf(node.base);
    return '';
}
const OPEN_DELIMS = new Set(['(', '[', '{']);
const CLOSE_DELIMS = new Set([')', ']', '}']);
/** 括号层级：只有层深为 0 的位置才允许断开，避免把 ln(1+x) 拆成两半 */
function delimiterDepths(children) {
    const depths = [];
    let depth = 0;
    for (const node of children) {
        const text = delimiterOf(node);
        // 不能用 '([{'.includes(text)：空字符串恒为 true，会把所有非文本节点误判为左括号
        if (OPEN_DELIMS.has(text))
            depth++;
        else if (CLOSE_DELIMS.has(text))
            depth = Math.max(0, depth - 1);
        depths.push(depth);
    }
    return depths;
}
/**
 * 找出可断点：括号外的逗号/中文标点之后，以及大型运算符之前。
 * 刻意不把运算符间距（space 节点）当断点，否则会留下「tan x −」这种行尾悬空运算符。
 *
 * 注意：中文只在标点处断开，绝不在汉字之间断——把「逻辑结构」拆成「逻/辑结构」
 * 无法阅读。超宽且无标点的中文片段保持整行，由渲染层横向滚动兜底。
 */
function findBreakCuts(children) {
    const depths = delimiterDepths(children);
    const cuts = [];
    for (let i = 0; i < children.length - 1; i++) {
        if (depths[i] !== 0)
            continue;
        const node = children[i];
        const next = children[i + 1];
        const nextText = delimiterOf(next);
        if ((next.type === 'bigop' || next.type === 'matrix') && node.type !== 'space') {
            cuts.push(i);
            continue;
        }
        const text = delimiterOf(node);
        const isPunctuation = node.type === 'text' && node.roman && WRAP_PUNCT.has(text);
        if (isPunctuation && !WRAP_NO_START.has(nextText))
            cuts.push(i);
    }
    return cuts;
}
/**
 * 分数是最后的退路：只有片段仍超宽时才把整个分数挪到下一行。
 * = 与 ∼ 等关系符不参与折行；断点是分数的左边，且上一行不能以运算符/关系符结尾。
 */
function findFractionCuts(children) {
    const depths = delimiterDepths(children);
    const cuts = [];
    for (let i = 1; i < children.length; i++) {
        if (children[i].type !== 'frac')
            continue;
        if (depths[i] !== 0 || depths[i - 1] !== 0)
            continue;
        let previous;
        for (let j = i - 1; j >= 0; j--) {
            if (children[j].type !== 'space') {
                previous = children[j];
                break;
            }
        }
        if (!previous || previous.type !== 'text' || WRAP_NO_START.has(delimiterOf(previous)))
            continue;
        cuts.push(i - 1);
    }
    return cuts;
}
function splitByCuts(children, cuts) {
    const segments = [];
    let start = 0;
    for (const cut of cuts) {
        segments.push(children.slice(start, cut + 1));
        start = cut + 1;
    }
    segments.push(children.slice(start));
    return segments;
}
/** 行首/行尾的间距节点没有语义，折行后去掉，避免新行莫名缩进 */
function trimLineSpaces(nodes) {
    const start = nodes.findIndex((node) => node.type !== 'space');
    if (start === -1)
        return [];
    let end = nodes.length - 1;
    while (end > start && nodes[end].type === 'space')
        end--;
    return nodes.slice(start, end + 1);
}
/**
 * 把一行过宽公式折成若干行；从尾部往前装，避免末尾只剩一个符号。
 * 断点只取括号外的结构边界；单个片段仍超宽时保持完整，由渲染层的横向滚动兜底。
 */
function wrapWideLine(row, limit) {
    var _a;
    const children = flattenRow((_a = row.children) !== null && _a !== void 0 ? _a : []);
    if (sumWidth(children) <= limit)
        return [row];
    const segments = splitByCuts(children, findBreakCuts(children))
        .flatMap((segment) => sumWidth(segment) <= limit
        ? [segment]
        : splitByCuts(segment, findFractionCuts(segment)));
    const lines = [];
    let current = [];
    let currentWidth = 0;
    for (let i = segments.length - 1; i >= 0; i--) {
        const segment = segments[i];
        const segmentWidth = sumWidth(segment);
        if (current.length > 0 && currentWidth + segmentWidth > limit) {
            lines.push(current);
            current = [];
            currentWidth = 0;
        }
        current.unshift(...segment);
        currentWidth += segmentWidth;
    }
    if (current.length > 0)
        lines.push(current);
    // 上面从尾段往前装行，lines 是倒序的
    return lines.reverse()
        .map((lineChildren) => trimLineSpaces(lineChildren))
        .filter((lineChildren) => lineChildren.length > 0)
        .map((lineChildren) => ({ type: 'row', children: lineChildren }));
}
/**
 * 解析结果缓存：解析是纯函数，同一公式串与宽度组合的结果永不变化。
 * 列表/搜索场景同一公式会被反复渲染（每次输入变化都会重渲染），
 * 缓存命中直接复用上次节点树，省去重复词法+语法解析。
 * 上限 2000 条（全库数百条公式，按不同折行宽度展开后仍远小于此），防极端场景内存膨胀。
 */
const parseCache = new Map();
/** 清空解析缓存（测试 / 基准测试用；业务代码通常不需要调用） */
function clearParseCache() {
    parseCache.clear();
}
/**
 * 解析公式并按宽度折成若干行。
 * 返回的每个元素都是一行（row 节点），可直接交给 `<formula-node node="{{line}}" />`。
 */
function parseLatexLines(input, options = {}) {
    var _a;
    if (!input)
        return [];
    const wrapWidth = (_a = options.wrapWidth) !== null && _a !== void 0 ? _a : exports.FORMULA_LINE_WIDTH_EM;
    const cacheKey = `${wrapWidth}|${input}`;
    const cached = parseCache.get(cacheKey);
    if (cached)
        return cached;
    const result = parseLatexLinesUncached(input, wrapWidth);
    if (parseCache.size < 2000)
        parseCache.set(cacheKey, result);
    return result;
}
function parseLatexLinesUncached(input, wrapWidth) {
    var _a, _b;
    const root = (0, parser_1.parseLatex)(input);
    const children = (_a = root.children) !== null && _a !== void 0 ? _a : [];
    const lines = [];
    let current = [];
    for (const node of children) {
        const isBreak = node.type === 'space' && (node.space === '0.6em' || node.space === '1.2em');
        if (isBreak) {
            // 换行时去掉上一行末尾作为分隔符的逗号
            const last = current[current.length - 1];
            if (last && last.type === 'text' && ((_b = last.text) === null || _b === void 0 ? void 0 : _b.trim()) === ',') {
                current.pop();
            }
            if (current.length > 0) {
                lines.push(current);
                current = [];
            }
            continue;
        }
        current.push(node);
    }
    if (current.length > 0)
        lines.push(current);
    const explicitRows = lines.length > 0 ? lines.map((items) => ({ type: 'row', children: items })) : [root];
    // \quad 是数据层的语义分行；单行仍超过可视宽度时再自动折行
    const rows = wrapWidth > 0
        ? explicitRows.flatMap((row) => wrapWideLine(row, wrapWidth))
        : explicitRows;
    // 数字段拆成兄弟文本节点：微信部分基础库下 text 套 text + wx:for 不渲染，
    // 在解析层拆分可让组件保持单个 text 直接渲染的可靠结构
    const result = rows.map((row) => splitNumericSubNodes(row));
    // 拆分产生的新节点会复制旧 id，这里把全部结果行放进同一棵临时树统一重排，
    // 保证 wx:key 在整次解析结果（跨所有行）内唯一
    (0, ids_1.assignIds)({ type: 'row', children: result });
    return result;
}
/**
 * 递归拆分树中的文本节点：把 "abc123def" 拆成 abc / 123 / def 三个兄弟节点，
 * 数字段携带 sans 标记（无衬线正体），其余保留原有 italic/roman 字形。
 */
function splitNumericSubNodes(node) {
    if (node.children)
        node.children = applyNumericSplit(node.children);
    if (node.numerator)
        node.numerator = splitNumericSubNodes(node.numerator);
    if (node.denominator)
        node.denominator = splitNumericSubNodes(node.denominator);
    if (node.base)
        node.base = splitNumericSubNodes(node.base);
    if (node.sup)
        node.sup = splitNumericSubNodes(node.sup);
    if (node.sub)
        node.sub = splitNumericSubNodes(node.sub);
    if (node.radicand)
        node.radicand = splitNumericSubNodes(node.radicand);
    if (node.index)
        node.index = splitNumericSubNodes(node.index);
    if (node.child)
        node.child = splitNumericSubNodes(node.child);
    if (node.rows) {
        node.rows = node.rows.map((row) => ({ ...row, cells: applyNumericSplit(row.cells) }));
    }
    return node;
}
function applyNumericSplit(nodes) {
    const out = [];
    for (const node of nodes) {
        if (node.type === 'text' && node.text && /\d/.test(node.text)) {
            const segs = node.text.split(/(\d+)/).filter((seg) => seg.length > 0);
            if (segs.length > 0) {
                for (const seg of segs) {
                    out.push({ ...node, text: seg, sans: /^\d+$/.test(seg) });
                }
                continue;
            }
        }
        out.push(splitNumericSubNodes(node));
    }
    return out;
}
