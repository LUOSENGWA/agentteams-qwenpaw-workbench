/**
 * F-V3-4 F-COLS：FilesSection 列表列（Finder 风格类型列 + files-ux-r2
 * 列分档按列表宽）——vitest 通道单测。
 *
 * 由 files-v3-4.test.ts 拆出：FilesSection.tsx 含 JSX，node
 * --experimental-strip-types（Node 24 含 --experimental-transform-types）
 * 不能加载 .tsx，原 F-COLS 段在 node 通道从未真正执行（打印
 * "all assertions passed" 后 import 即崩）。vitest 走 vite 管线，
 * .tsx 无障碍。
 */
import { expect, test } from "vitest";

// FilesSection / icons 的模块顶层读 window.QwenPaw.host（React / antd）→
// 动态 import 前先装最小宿主 shim。
const ReactNS = (await import("react")).default as unknown;
(globalThis as Record<string, unknown>).window = {
  QwenPaw: {
    host: {
      React: ReactNS,
      antd: {},
      antdIcons: {},
      useLocale: () => "zh",
      useTheme: () => "light",
    },
  },
};

const { fileTypeLabel, columnsFor, listGrid } = await import(
  "../src/manage/FilesSection.tsx"
);

test("fileTypeLabel：扩展名大写 + 目录语义", () => {
  expect(fileTypeLabel({ name: "a.PNG", type: "file", size: 1 })).toBe("PNG");
  // 目录判定（isEntryDir 双形态）：type="directory"（合法值）或新形态
  // type 缺省 + path 尾斜杠。原测试写 type="dir" = 任何形态下的非法值
  // （isEntryDir 只认 "directory"），因该段从未真正执行过而漏了 10+ 个
  // beta——首次真正执行即暴露。
  expect(fileTypeLabel({ name: "docs", type: "directory" })).toBe("文件夹");
  expect(fileTypeLabel({ name: "docs", path: "files/docs/" })).toBe("文件夹");
});

test("listGrid：轨道数 = 列数（显式列，无隐式 auto 轨）；操作轨 152px", () => {
  expect(listGrid(["name", "size", "type", "modified", "actions"])).toBe(
    "minmax(0, 1fr) 72px 84px 120px 152px",
  );
  expect(listGrid(["select", "name", "more"])).toBe("44px minmax(0, 1fr) 44px");
});

test("columnsFor：列分档按列表列宽（≥900 全列 / <900 收修改 / <700 名称+更多）", () => {
  expect(columnsFor(950, false).showUpdatedAt).toBe(true);
  expect(columnsFor(680, false).showUpdatedAt).toBe(false);
  expect(columnsFor(680, false).compactActions).toBe(true);
  expect(columnsFor(950, false).compactActions).toBe(false);
});
