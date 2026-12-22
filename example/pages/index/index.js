Page({
  data: {
    dark: false,
    sizes: [16, 20, 24],
    fontSize: 20,
    wrapWidth: 14,
    codeSnippet: '<formula-view latex="{{latex}}" font-size="{{20}}" wrap-width="{{14}}" />',
    blocks: [
      {
        id: 'quadratic',
        title: '一元二次方程求根公式',
        tag: '分式 · 根号 · 多行',
        latex: 'ax^2 + bx + c = 0, \\quad x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
        note: '\\quad 把方程与求根公式分成上下两行；行尾作为分隔符的逗号会被自动去掉。'
      },
      {
        id: 'limits',
        title: '两个重要极限',
        tag: '极限 · 上下限堆叠',
        latex: '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1 \\quad \\lim_{x \\to \\infty} \\left(1 + \\frac{1}{x}\\right)^x = e',
        note: 'lim 的下标自动堆叠在正下方；sin、ln 等函数名使用正体并在后面留出空隙。'
      },
      {
        id: 'parts',
        title: '分部积分公式',
        tag: '积分 · 右侧上下限',
        latex: '\\int_a^b u\\,\\mathrm{d}v = \\left. uv \\right|_a^b - \\int_a^b v\\,\\mathrm{d}u',
        note: '积分的上下限排在符号右侧；\\left. 与 \\right| 生成带上下标的代入竖线。'
      },
      {
        id: 'double-integral',
        title: '二重积分化为累次积分',
        tag: '重积分 · 嵌套上下限',
        latex: '\\iint_D f(x,y)\\,\\mathrm{d}\\sigma = \\int_a^b \\mathrm{d}x \\int_{\\varphi_1(x)}^{\\varphi_2(x)} f(x,y)\\,\\mathrm{d}y',
        note: '\\iint 与 \\int 共用「右侧上下限」布局；开启 14em 折行时第二个积分号前自动换成两行，切到「关闭折行」会合并回一行。'
      },
      {
        id: 'determinant',
        title: '二阶行列式',
        tag: 'vmatrix 环境',
        latex: '\\begin{vmatrix} a_{11} & a_{12} \\\\ a_{21} & a_{22} \\end{vmatrix} = a_{11}a_{22} - a_{12}a_{21}',
        note: '& 分列、\\\\ 分行，外层自动套上竖线定界符。'
      },
      {
        id: 'matrix',
        title: '矩阵乘法',
        tag: 'pmatrix 环境',
        latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} \\begin{pmatrix} x \\\\ y \\end{pmatrix} = \\begin{pmatrix} ax+by \\\\ cx+dy \\end{pmatrix}',
        note: 'matrix / pmatrix / bmatrix / Bmatrix / vmatrix / Vmatrix / cases 均可直接使用。'
      },
      {
        id: 'cases',
        title: '分段函数',
        tag: 'cases 环境',
        latex: 'f(x) = \\begin{cases} x^2, & x \\ge 0 \\\\ -x, & x < 0 \\end{cases}',
        note: 'cases 左侧单花括号、右侧不封闭，适合写分段定义与分类讨论。'
      },
      {
        id: 'derivatives',
        title: '高阶导数公式',
        tag: '长公式 · 自动折行',
        latex: '(\\sin x)^{(n)} = \\sin\\left(x + \\frac{n\\pi}{2}\\right), \\quad (\\cos x)^{(n)} = \\cos\\left(x + \\frac{n\\pi}{2}\\right), \\quad (\\ln(1+x))^{(n)} = \\frac{(-1)^{n-1}(n-1)!}{(1+x)^n}',
        note: '三段公式由 \\quad 分成三行；每行保持完整，不会从等号或加号中间拆开。'
      },
      {
        id: 'search-wrap',
        title: '查找算法一览（中文自动折行）',
        tag: '中文标点断行',
        latex: '\\text{顺序查找、折半查找、分块查找、二叉排序树、平衡二叉树、散列表查找}',
        note: '一整段中文没有运算符，只在顿号处断成 3 行；切到「关闭折行」会合并为一行，由横向滚动兜底。'
      },
      {
        id: 'accents',
        title: '根式、重音与中文混排',
        tag: 'n 次根 · 重音 · \\text',
        latex: '\\sqrt[n]{\\frac{a}{b}} + \\overline{z} + \\vec{AB} \\quad \\hat{x} + \\tilde{y} \\quad \\text{当 } \\Delta \\ge 0 \\text{ 时，方程有实根}',
        note: '\\text{} 内保持正体中文；公式字号随上方「字号」按钮实时变化。'
      }
    ],
    inlines: [
      {
        id: 'i1',
        text: '已知 $f(x) = \\ln(1+x)$，求 $f\'\'(0)$ 与曲线在 $x = 0$ 处的切线方程。'
      },
      {
        id: 'i2',
        text: '当 $a \\ne 0$ 时，方程 $ax^2 + bx + c = 0$ 的两根为 $x_{1,2} = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}$。'
      },
      {
        id: 'i3',
        text: '积分区域 $D=\\{(x,y)\\mid a≤x≤b,\\ \\varphi_1(x)≤y≤\\varphi_2(x)\\}$，先对 $y$ 积分再对 $x$ 积分。'
      },
      {
        id: 'i4',
        text: '快速排序平均时间复杂度 $O(n \\log n)$，归并排序需要 $O(n)$ 的辅助空间。'
      },
      {
        id: 'i5',
        text: '哈希函数 $H(key) = key \\bmod p$，其中 $p$ 取不大于表长的最大质数。'
      },
      {
        id: 'i6',
        text: '定积分 $\\int_a^b f(x)\\,\\mathrm{d}x$ 的几何意义是曲边梯形的面积。'
      }
    ]
  },

  onPickSize(event) {
    this.setData({ fontSize: Number(event.currentTarget.dataset.size) })
  },

  onPickWrap(event) {
    this.setData({ wrapWidth: Number(event.currentTarget.dataset.wrap) })
  },

  onLight() {
    this.setData({ dark: false })
  },

  onDark() {
    this.setData({ dark: true })
  },

  onShareAppMessage() {
    return {
      title: 'Tessera · 微信小程序原生 LaTeX 渲染组件',
      path: '/pages/index/index'
    }
  }
})