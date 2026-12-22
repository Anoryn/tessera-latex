"use strict";
/**
 * LaTeX 子集支持的符号表与排版常量。
 * 所有映射都是纯数据，渲染端（WXML/WXSS）不直接依赖本文件。
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.FUNCTION_NAMES = exports.CLOSERS = exports.OPENERS = exports.BINARIES = exports.RELATIONS = exports.DELIMITER_MAP = exports.ENV_DELIMITERS = exports.LARGE_OPS = exports.INTEGRAL_COMMANDS = exports.BIGOP_COMMANDS = exports.ROMAN_COMMANDS = exports.SYMBOL_MAP = void 0;
/** 命令 → Unicode 符号（希腊字母、运算符、关系符、函数名等） */
exports.SYMBOL_MAP = {
    // 希腊字母
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ',
    sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ',
    psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
    Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    // 运算符与关系符
    infty: '∞', partial: '∂', nabla: '∇', pm: '±', mp: '∓', times: '×',
    div: '÷', cdot: '·', ast: '∗', star: '⋆', circ: '∘', bullet: '•',
    le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', ne: '≠', approx: '≈',
    sim: '∼', simeq: '≃', cong: '≅', equiv: '≡', propto: '∝', doteq: '≐',
    to: '→', rightarrow: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔',
    Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', mapsto: '↦',
    in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃',
    supseteq: '⊇', cup: '∪', cap: '∩', emptyset: '∅', varnothing: '∅',
    forall: '∀', exists: '∃', nexists: '∄', neg: '¬', land: '∧', lor: '∨',
    sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭',
    oint: '∮', bigoplus: '⊕', bigotimes: '⊗', bigcup: '⋃', bigcap: '⋂',
    angle: '∠', triangle: '△', perp: '⊥', parallel: '∥', therefore: '∴',
    because: '∵', degree: '°', prime: '′', ell: 'ℓ', hbar: 'ℏ',
    ldots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱', dots: '…',
    // 定界符（\left / \right 之外的直接写法）
    langle: '⟨', rangle: '⟩', lvert: '|', rvert: '|', vert: '|',
    lVert: '‖', rVert: '‖', colon: ':',
    // 函数名（罗马体）
    sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc',
    arcsin: 'arcsin', arccos: 'arccos', arctan: 'arctan',
    sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
    ln: 'ln', log: 'log', lg: 'lg', exp: 'exp', lim: 'lim',
    max: 'max', min: 'min', sup: 'sup', inf: 'inf', limsup: 'limsup', liminf: 'liminf',
    det: 'det', dim: 'dim', ker: 'ker', deg: 'deg', gcd: 'gcd', mod: 'mod', arg: 'arg',
    Re: 'Re', Im: 'Im'
};
/** 以正体渲染的命令（函数名等） */
exports.ROMAN_COMMANDS = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
    'sinh', 'cosh', 'tanh', 'ln', 'log', 'lg', 'exp', 'lim', 'max', 'min',
    'sup', 'inf', 'limsup', 'liminf', 'det', 'dim', 'ker', 'deg', 'gcd',
    'mod', 'arg', 'Re', 'Im',
    // 定界符按正体渲染，不随变量斜体
    'langle', 'rangle', 'lvert', 'rvert', 'vert', 'lVert', 'rVert', 'colon'
]);
/**
 * 大型运算符命令：上下限贴附在符号上。
 * 积分类（int*）上下限排在右侧，其余（sum / prod / lim / max …）上下堆叠。
 */
exports.BIGOP_COMMANDS = new Set([
    'int', 'iint', 'iiint', 'oint', 'sum', 'prod', 'coprod', 'lim', 'limsup',
    'liminf', 'max', 'min', 'sup', 'inf', 'bigcup', 'bigcap', 'bigoplus', 'bigotimes'
]);
/** 积分族：上下限排在符号右侧（与 amsmath 中 \int、\iint 等的默认行为一致） */
exports.INTEGRAL_COMMANDS = new Set(['int', 'iint', 'iiint', 'oint']);
/** WXSS 里放大到 1.55em 的运算符字形 */
exports.LARGE_OPS = new Set([
    '∑', '∏', '∐', '∫', '∬', '∭', '∮', '⋃', '⋂', '⊕', '⊗'
]);
/** 矩阵 / 分段函数等环境对应的左右定界符 */
exports.ENV_DELIMITERS = {
    matrix: ['', ''],
    pmatrix: ['(', ')'],
    bmatrix: ['[', ']'],
    Bmatrix: ['{', '}'],
    vmatrix: ['|', '|'],
    Vmatrix: ['‖', '‖'],
    cases: ['{', '']
};
/** \left / \right 后跟的定界符映射 */
exports.DELIMITER_MAP = {
    '.': '',
    '{': '{',
    '}': '}',
    lbrace: '{',
    rbrace: '}',
    lbracket: '[',
    rbracket: ']',
    langle: '⟨',
    rangle: '⟩'
};
/** 关系符、二元运算符：渲染时自动补间距，避免 x=1 挤在一起 */
exports.RELATIONS = new Set([
    '=', '≤', '≥', '≠', '≈', '∼', '≃', '≅', '≡', '∝', '⇔', '⇒', '→', '←', '↔',
    '⊂', '⊆', '∈', '<', '>'
]);
exports.BINARIES = new Set(['+', '−', '×', '÷', '·', '±', '∓', '∘', '∗', '-']);
exports.OPENERS = new Set(['(', '[', '{', '|', '⟨']);
exports.CLOSERS = new Set([')', ']', '}', '|', '⟩']);
/** 函数名后面要跟一点空隙，避免 \ln a 显示成 "lna" */
exports.FUNCTION_NAMES = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
    'sinh', 'cosh', 'tanh', 'ln', 'log', 'lg', 'exp', 'sgn'
]);
