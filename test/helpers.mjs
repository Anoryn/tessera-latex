/** 测试辅助：遍历 FormulaNode 树 */
const CHILD_FIELDS = ['numerator', 'denominator', 'base', 'sup', 'sub', 'radicand', 'index', 'child']

export function walkNodes(node, visit) {
  if (!node || typeof node !== 'object') return
  visit(node)
  if (Array.isArray(node.children)) {
    for (const child of node.children) walkNodes(child, visit)
  }
  for (const field of CHILD_FIELDS) {
    if (node[field]) walkNodes(node[field], visit)
  }
  if (Array.isArray(node.rows)) {
    for (const row of node.rows) {
      for (const cell of row.cells ?? []) walkNodes(cell, visit)
    }
  }
}

export function collectNodes(root) {
  const nodes = []
  walkNodes(root, (node) => nodes.push(node))
  return nodes
}

/** 按渲染顺序拼接所有 text 节点的文本（用于断言公式的可见内容） */
export function visibleText(root, out = '') {
  if (!root || typeof root !== 'object') return out
  if (root.type === 'text') out += root.text ?? ''
  if (Array.isArray(root.children)) {
    for (const child of root.children) out = visibleText(child, out)
  }
  for (const field of CHILD_FIELDS) {
    if (root[field]) out = visibleText(root[field], out)
  }
  if (Array.isArray(root.rows)) {
    for (const row of root.rows) {
      for (const cell of row.cells ?? []) out = visibleText(cell, out)
    }
  }
  return out
}

/** 找到第一个满足条件的节点 */
export function findNode(root, predicate) {
  let found
  walkNodes(root, (node) => {
    if (!found && predicate(node)) found = node
  })
  return found
}

export function idsOf(nodes) {
  return nodes.flatMap((node) => collectNodes(node)).map((node) => node.id)
}

export function assertUniqueIds(assert, nodes, label = '') {
  const ids = idsOf(nodes)
  for (const id of ids) assert.equal(typeof id, 'number', `${label} 存在缺少 id 的节点`)
  assert.equal(new Set(ids).size, ids.length, `${label} 节点 id 不唯一`)
}