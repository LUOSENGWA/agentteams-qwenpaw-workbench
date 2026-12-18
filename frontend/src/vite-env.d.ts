/// <reference types="vite/client" />

/** 构建期注入的插件版本（vite define，来源 package.json）。
 * 顶部版本号显示用它——永远等于当前 dist 的版本（不受后端进程未重启影响）。 */
declare const __PLUGIN_VERSION__: string;

// 0.5.2-beta7.4：CHANGELOG.md ?raw 导入 = 构建期嵌入仓库根 CHANGELOG 原始
// 内容（用户裁决「workbench beta 可见 CHANGELOG」；lead 2026-11-21 指令）。
declare module "*.md?raw" {
  const content: string;
  export default content;
}
