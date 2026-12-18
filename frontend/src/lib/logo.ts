/**
 * （去掉占位 emoji，直接用 AgentTeams 新品牌绿色 A 标识。
 * 资产为 128×128 方形画布内的透明 mark；旧文件名保持不变，避免宿主/插件引用变动。
 *
 * `?inline` 后缀强制 Vite 把 SVG 内联为 data URI 字符串常量——插件 dist 必须
 * 单文件（blob URL 执行，无 base URL，外部资源文件加载不了，见 vite.config.ts
 * no-module-imports-guard 头注）。
 */
export { default as logoUrl } from "../assets/agentteams-logo.svg?inline";
