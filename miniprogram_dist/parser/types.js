"use strict";
/**
 * Tessera 渲染内核的公共类型。
 *
 * 解析结果是一棵纯 JSON 的节点树（FormulaNode），不依赖任何 DOM / Vue / 小程序 API，
 * 因此同一份节点树既能直接喂给原生组件 `<formula-node node="{{...}}" />`，
 * 也能在 Node 里做单元测试、宽度估算或二次加工。
 */
Object.defineProperty(exports, "__esModule", { value: true });
