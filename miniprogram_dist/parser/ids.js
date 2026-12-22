"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assignIds = assignIds;
/**
 * 为节点树分配渲染 key（1..n，前序遍历）。
 * 每次 parseLatex / parseLatexLines 结束前调用，保证同一次结果内 id 唯一，
 * 供原生组件 WXML 的 wx:key="id" 使用。
 */
function assignIds(root) {
    let next = 1;
    const visit = (node) => {
        if (!node)
            return;
        node.id = next++;
        if (node.children) {
            for (const child of node.children)
                visit(child);
        }
        visit(node.numerator);
        visit(node.denominator);
        visit(node.base);
        visit(node.sup);
        visit(node.sub);
        visit(node.radicand);
        visit(node.index);
        visit(node.child);
        if (node.rows) {
            for (const row of node.rows) {
                row.id = next++;
                for (const cell of row.cells)
                    visit(cell);
            }
        }
    };
    visit(root);
}
