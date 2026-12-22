/**
 * inline-math-text · 中文与行内公式混排组件
 *
 * <inline-math-text text="当 $a \ne 0$ 时，方程有两实根" />
 * 把 $...$ 之间的内容解析为行内公式，其余按普通文字渲染；
 * 未闭合的单个 $ 原样保留在文本里。
 */
const { parseInlineMath } = require('../../index.js')
const { toCssSize } = require('../../shared/css.js')

function buildRootStyle(fontSize, color) {
  let style = ''
  if (fontSize !== '' && fontSize !== null && fontSize !== undefined) {
    const size = toCssSize(fontSize, '')
    if (size) style += 'font-size: ' + size + ';'
  }
  const nextColor = typeof color === 'string' ? color.trim() : ''
  if (nextColor) style += ' color: ' + nextColor + ';'
  return style
}

Component({
  options: {
    styleIsolation: 'isolated'
  },
  properties: {
    /** 含 $...$ 行内公式的混排文本 */
    text: {
      type: String,
      value: ''
    },
    /** 可选字号：留空则继承父级字号；数字按 px，字符串可带 rpx / em 等单位 */
    fontSize: {
      type: null,
      value: ''
    },
    /** 可选文字颜色；留空则继承页面颜色 */
    color: {
      type: String,
      value: ''
    }
  },
  data: {
    parts: [],
    rootStyle: ''
  },
  lifetimes: {
    attached() {
      this._apply(false)
    }
  },
  observers: {
    'text, fontSize, color': function (text, fontSize, color) {
      this._apply(false, text, fontSize, color)
    }
  },
  methods: {
    _apply(force, text, fontSize, color) {
      const props = this.properties
      const nextText = text === undefined ? props.text : text
      const nextFontSize = fontSize === undefined ? props.fontSize : fontSize
      const nextColor = color === undefined ? props.color : color
      const key = nextFontSize + '|' + nextColor + '|' + (nextText || '')
      if (!force && key === this._lastKey) return
      this._lastKey = key
      this.setData({
        parts: parseInlineMath(nextText || ''),
        rootStyle: buildRootStyle(nextFontSize, nextColor)
      })
    }
  }
})