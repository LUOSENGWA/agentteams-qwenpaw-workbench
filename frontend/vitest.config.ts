// vitest 入口（M2 #1526 模块更新单测引入）：include 只取
// tests 目录下 *.vitest.test.ts（vitest 风格，本批新增）。
// 既有 14 个 tests/*.test.ts 是 node-assert 风格（node
// --experimental-strip-types 直接跑，无 vitest 套件块——若纳入 vitest
// 会报 "No test suite found"），不进 include、行为不变。
// 纯对象导出（不 import vitest/config——npx 缓存环境下该说明符
// 解析不到；对象形态与 defineConfig 等价）。
export default {
  // 测试管线走 vite dev server：WorkbenchPage.tsx 合法 import 仓库根的
  // CHANGELOG.md?raw（../../CHANGELOG.md，frontend/ 上一级）——vite ≥6 的
  // fs.allow 默认只放行项目根，vitest（npx 拉新 = vite 8 系）下该 import
  // 报 "Denied ID ...CHANGELOG.md?raw" 整套件 load 失败。显式放行仓库根
  // （".."），生产 vite build 不走 fs.allow，零影响。
  server: {
    fs: { allow: [".."] },
  },
  test: {
    include: ["tests/**/*.vitest.test.ts"],
    // model-provider-follow 是 gate 通道测试（主通道 node scripts/vitest-gate.mjs，
    // 直跑 node --experimental-strip-types）：路径锚点依赖 process.argv[1] 上一级
    // 为 frontend/，vitest 下 argv[1] 指向 npx 缓存内 vitest 自身 → 顶层 readSrc
    // 即 ENOENT。文件名 *.vitest.test.ts 的 glob 碰撞，非 vitest 可跑形态；
    // gate 通道为其权威通道（16/16 绿），排除出 vitest 通道避免误报套件失败。
    exclude: ["tests/model-provider-follow.vitest.test.ts"],
    environment: "node",
  },
};
