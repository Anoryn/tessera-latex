/**
 * formula-view · 块级公式组件
 *
 * <formula-view latex="\frac{1}{2}" />
 * 解析 → \quad 语义分行 → 超宽自动折行 → 逐行交给 formula-node 递归渲染。
 * 文字颜色与字体默认继承页面（:host { color: inherit }），也可用 color / font-size 显式覆盖。
 */
const { parseLatexLines, FORMULA_LINE_WIDTH_EM } = require('../../index.js')
const { toCssSize } = require('../../shared/css.js')

function buildRootStyle(fontSize, color) {
  let style = 'font-size: ' + toCssSize(fontSize, '17px') + ';'
  const nextColor = typeof color === 'string' ? color.trim() : ''
  if (nextColor) style += ' color: ' + nextColor + ';'
  return style
}

Component({
  options: {
    styleIsolation: 'isolated'
  },
  properties: {
    /** LaTeX 公式源码（块级） */
    latex: {
      type: String,
      value: ''
    },
    /** 字号：数字按 px 处理（17 → 17px），也可传 "34rpx" / "1.2em" 等带单位字符串 */
    fontSize: {
      type: null,
      value: 17
    },
    /** 单行最大宽度（单位 em，按字形估算）；传 0 关闭自动折行。默认 14em */
    wrapWidth: {
      type: Number,
      value: FORMULA_LINE_WIDTH_EM
    },
    /** 文字颜色；留空则继承页面颜色（配合 CSS 变量可自动适配深色模式） */
    color: {
      type: String,
      value: ''
    }
  },
  data: {
    lines: [],
    rootStyle: 'font-size: 17px;'
  },
  lifetimes: {
    attached() {
      // 兜底：部分基础库下 observers 不一定在初始化时触发；若已算过则 key 相同直接跳过
      this._apply(false)
    }
  },
  observers: {
    'latex, wrapWidth, fontSize, color': function (latex, wrapWidth, fontSize, color) {
      this._apply(false, latex, wrapWidth, fontSize, color)
    }
  },
  methods: {
    _apply(force, latex, wrapWidth, fontSize, color) {
      const props = this.properties
      const nextLatex = latex === undefined ? props.latex : latex
      const nextWrap = wrapWidth === undefined ? props.wrapWidth : wrapWidth
      const nextFontSize = fontSize === undefined ? props.fontSize : fontSize
      const nextColor = color === undefined ? props.color : color
      const numericWrap = nextWrap === '' || nextWrap === null || nextWrap === undefined ? NaN : Number(nextWrap)
      const limit = Number.isFinite(numericWrap) ? numericWrap : FORMULA_LINE_WIDTH_EM
      const key = limit + '|' + nextFontSize + '|' + nextColor + '|' + (nextLatex || '')
      if (!force && key === this._lastKey) return
      this._lastKey = key
      this.setData({
        lines: parseLatexLines(nextLatex || '', { wrapWidth: limit }),
        rootStyle: buildRootStyle(nextFontSize, nextColor)
      })
    }
  }
})