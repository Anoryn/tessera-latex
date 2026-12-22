/**
 * Tessera · 微信小程序原生 LaTeX 渲染组件
 *
 * 对外导出解析 / 排版内核与类型，组件文件位于 miniprogram_dist/components/。
 * 业务方通常只需要在页面 json 里注册组件；只有需要预解析、宽度估算或自定义渲染时
 * 才需要 require 本入口。
 */
export * from './parser/index';
export { toCssSize } from './shared/css';
