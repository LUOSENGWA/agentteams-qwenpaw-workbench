#!/usr/bin/env node
/**
 * ui-harness-nmh.mjs — P0-B 验收：NMH 卡 / 任务向导 / 管理栏 + KB 降级
 *（playwright-core + chromium + 本地 http.server + esbuild 现场打包 4 入口）。
 * 视口矩阵：1440 / 1024 / 390 × light / dark × zh / en。
 * 场景（数据 = 离线 fixture，见 harness/entry-*.tsx）：
 *  nmh page   A1 第 2/5 题卡（suggested 仅徽章绝不自动选中）/ A2 终局题 /
 *             A3 fail-closed（无 nmh 源 → 不渲染）/ A4 lock 决议卡；
 *             全组零 pageerror（S1）
 *  wiz page   三步向导（项目/房间 → 需求描述 → 确认）：选入口 → 填
 *             标题/描述 → 预览；既有项目模式截图（S5-S7）
 *  manage page L1 9 行 / L2 4 行（L1 域整行隐藏：CRD/人员/集群/知识库/模型，
 *             0.5.1-beta1.3；S6-S7c，zh 变体加标签缺席断言）
 *  kb page    ?probe=503 未接线标签 / 404 未部署标签 / 200 无标签，
 *             全程无错误弹窗（S8-S10）
 * 运行：cd frontend && node scripts/ui-harness-nmh.mjs
 */
import http from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import esbuild from "esbuild";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const SHOT_DIR = process.env.SHOT_DIR || "/tmp/uih-shots";
mkdirSync(SHOT_DIR, { recursive: true });

const ENTRIES = [
  ["nmh", "bundle-nmh.js"],
  ["wiz", "bundle-wiz.js"],
  ["manage", "bundle-manage.js"],
  ["kb", "bundle-kb.js"],
];
for (const [pageName, out] of ENTRIES) {
  await esbuild.build({
    entryPoints: [path.join(FRONTEND_DIR, "harness", "entry-" + pageName + ".tsx")],
    bundle: true,
    outfile: path.join(FRONTEND_DIR, "harness", out),
    format: "iife",
    platform: "browser",
    jsx: "transform",
    target: "es2020",
    logLevel: "silent",
  });
}

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  const filePath = path.join(FRONTEND_DIR, url);
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    res.end();
    return;
  }
  try {
    const data = readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type":
        ext === ".js" || ext === ".mjs"
          ? "text/javascript"
          : ext === ".css"
            ? "text/css"
            : "text/html",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found: " + url);
  }
});
const port = 4197;
await new Promise((r) => server.listen(port, "127.0.0.1", r));

const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const results = [];
function assert(name, cond, detail) {
  results.push({ name: name, ok: !!cond });
  console.log((cond ? "PASS" : "FAIL") + "  " + name + (cond ? "" : "  — " + String(detail).slice(0, 300)));
}

const VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 1024, h: 768 },
  { w: 390, h: 844 },
];

async function openPage(pageName, w, h, theme, lang, extra) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  let qs = "theme=" + theme + "&lang=" + lang;
  if (extra && Object.keys(extra).length) {
    qs += "&" + Object.entries(extra).map(([k, v]) => k + "=" + v).join("&");
  }
  await page.goto("http://127.0.0.1:" + port + "/harness/page-" + pageName + ".html?" + qs);
  await page.waitForTimeout(1500);
  return { ctx, page, errs };
}

function shotName(pageName, w, theme, lang, probe) {
  return pageName + "-" + w + "-" + theme + (lang === "en" ? "-en" : "") + (probe ? "-" + probe : "") + ".png";
}

// ── nmh page：全矩阵（3 视口 × light/dark × zh/en = 12 组）──
for (const { w, h } of VIEWPORTS) {
  for (const theme of ["light", "dark"]) {
    for (const lang of ["zh", "en"]) {
      const { ctx, page, errs } = await openPage("nmh", w, h, theme, lang);
      await page.screenshot({ path: path.join(SHOT_DIR, shotName("nmh", w, theme, lang)) });
      assert("S1 nmh 零 pageerror (" + w + "-" + theme + "-" + lang + ")", errs.length === 0, errs.join("; ").slice(0, 300));
      if (w === 1440 && theme === "light" && lang === "zh") {
        const bodyText = await page.textContent("#root");
        assert("S2 A1 一次一问题头（第 2/5 题）", bodyText.indexOf("第 2/5 题") !== -1, bodyText.slice(0, 200));
        assert("S2 A1 suggested 徽章（推荐）", bodyText.indexOf("推荐") !== -1);
        assert("S2 A1 选项标签渲染", bodyText.indexOf("缓存首屏 30s") !== -1 && bodyText.indexOf("直连查询") !== -1);
        const checked = await page.locator("[data-harness^=A1] input:checked").count();
        assert("S2 A1 suggested 绝不自动选中（无 checked 控件）", checked === 0, "checked=" + checked);
        assert("S3 A2 终局题徽章", bodyText.indexOf("终局题") !== -1);
        const a3Count = await page.locator("[data-harness-a3] button, [data-harness-a3] .ant-card, [data-harness-a3] .ant-btn").count();
        assert("S3 A3 fail-closed（无 nmh 源 → 卡不渲染）", a3Count === 0, "count=" + a3Count);
        assert("S4 A4 lock 决议卡（已锁定 + 锁定时间 + 决策等级）", bodyText.indexOf("锁定时间") !== -1 && bodyText.indexOf("决策等级") !== -1);
        assert("S4 A4 spec 四字段（目标/验收/排除范围）", bodyText.indexOf("目标") !== -1 && bodyText.indexOf("验收") !== -1 && bodyText.indexOf("排除范围") !== -1);
        assert("S4 A4 extras（其他 envelope 字段）", bodyText.indexOf("其他 envelope 字段") !== -1);
      }
      await ctx.close();
    }
  }
}

// ── wiz page：1440 light zh 三步驱动 ──
{
  const { ctx, page, errs } = await openPage("wiz", 1440, 900, "light", "zh");
  const modal = page.locator(".ant-modal");
  assert("S5 向导弹窗（新建任务）", (await modal.count()) === 1, "count=" + (await modal.count()));
  let bodyText = await page.locator(".ant-modal").textContent();
  assert("S5 step1 模式行（新建项目/既有项目）", bodyText.indexOf("新建项目") !== -1 && bodyText.indexOf("既有项目") !== -1);
  assert("S5 step1 目标行（Leader + 跨团队 Manager）", bodyText.indexOf("Alpha · Alice (Leader)") !== -1 && bodyText.indexOf("跨团队入口") !== -1);
  await page.screenshot({ path: path.join(SHOT_DIR, "wiz-step1-new-1440-light.png") });

  // 既有项目模式：模式行 → Select（fixture 2 条）→ 选中
  await page.getByText("既有项目", { exact: true }).first().click();
  await page.waitForTimeout(500);
  await page.locator(".ant-modal .ant-select").first().click();
  await page.waitForTimeout(500);
  const optCount = await page.locator(".ant-select-item-option").count();
  const optText = (await page.locator(".ant-select-item").allTextContents()).join("|");
  assert("S5 既有项目列表渲染（fixture 2 条）", optCount === 2 && optText.indexOf("搜索体验优化") !== -1 && optText.indexOf("计费系统迁移") !== -1, "count=" + optCount);
  await page.locator(".ant-select-item-option", { hasText: "搜索体验优化" }).first().click();
  await page.waitForTimeout(400);
  bodyText = await page.locator(".ant-modal").textContent();
  assert("S5 选中回显（搜索体验优化 · active）", bodyText.indexOf("搜索体验优化") !== -1);
  await page.screenshot({ path: path.join(SHOT_DIR, "wiz-step1-existing-1440-light.png") });

  // 新建项目 + 选入口 → 下一步
  await page.getByText("新建项目", { exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.getByText("Alpha · Alice (Leader)", { exact: true }).click();
  await page.waitForTimeout(300);
  const nextBtn = page.getByRole("button", { name: "下一步" });
  assert("S5 step1 选入口后下一步可用", (await nextBtn.count()) === 1 && (await nextBtn.isDisabled()) === false);
  await nextBtn.click();
  await page.waitForTimeout(500);
  bodyText = await page.locator(".ant-modal").textContent();
  assert("S6 step2（任务标题/需求描述/期望完成）", bodyText.indexOf("任务标题") !== -1 && bodyText.indexOf("需求描述") !== -1 && bodyText.indexOf("期望完成") !== -1);
  await page.locator('input[placeholder="一句话说明要做什么"]').fill("列表分页 P95 < 200ms");
  await page.locator('textarea[placeholder="做什么 / 为什么 / 完成标准（1-2000 字）"]').fill("为什么：分页接口冷查询超 800ms。\n完成标准：P95 < 200ms，缓存命中率 > 80%。");
  await page.locator('input[placeholder="期望时间/里程碑（自由文本）"]').fill("12/1 发版前");
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, "wiz-step2-filled-1440-light.png") });
  await page.getByRole("button", { name: "下一步" }).click();
  await page.waitForTimeout(500);
  bodyText = await page.locator(".ant-modal").textContent();
  assert("S7 step3 预览（确认发起 + 标题回显）", bodyText.indexOf("确认发起") !== -1 && bodyText.indexOf("列表分页 P95 < 200ms") !== -1);
  await page.screenshot({ path: path.join(SHOT_DIR, "wiz-step3-confirm-1440-light.png") });
  assert("S5-S7 wiz 零 pageerror", errs.length === 0, errs.join("; ").slice(0, 300));
  await ctx.close();
}

// ── wiz page：en 变体（零错误 + 截图）──
{
  const { ctx, page, errs } = await openPage("wiz", 1440, 900, "light", "en");
  await page.screenshot({ path: path.join(SHOT_DIR, shotName("wiz", 1440, "light", "en")) });
  assert("S5 wiz en 零 pageerror", errs.length === 0, errs.join("; ").slice(0, 300));
  await ctx.close();
}

// ── manage page：L1 域门控（0.5.1-beta1.3：L2 不渲染 CRD/人员/集群/知识库/模型行）──
for (const theme of ["light", "dark"]) {
  const lang = theme === "light" ? "zh" : "en";
  const { ctx, page, errs } = await openPage("manage", 1440, 900, theme, lang);
  await page.screenshot({ path: path.join(SHOT_DIR, shotName("manage", 1440, theme, lang)), fullPage: true });
  const adminCount = await page.locator('[data-harness="rail-admin"] button').count();
  const nonCount = await page.locator('[data-harness="rail-nonadmin"] button').count();
  assert("S6 admin rail 9 行 (" + theme + ")", adminCount === 9, "count=" + adminCount);
  assert("S7 L2 rail 4 行（L1 域整行隐藏）(" + theme + ")", nonCount === 4, "count=" + nonCount);
  if (lang === "zh") {
    const nonTexts = (await page.locator('[data-harness="rail-nonadmin"] button').allTextContents()).join("|");
    const adminTexts = (await page.locator('[data-harness="rail-admin"] button').allTextContents()).join("|");
    assert(
      "S7b L2 rail 无 L1 域入口（CRD/人员/集群/知识库/模型）",
      ["CRD 管理", "人员管理", "集群管理", "知识库"].every((s) => nonTexts.indexOf(s) === -1) &&
        nonTexts.indexOf("模型") === -1,
      nonTexts,
    );
    assert(
      "S7c L2 rail 保留可见域（团队/文件/自检/配置）",
      ["团队管理", "文件管理", "自检", "配置"].every((s) => nonTexts.indexOf(s) !== -1),
      nonTexts,
    );
    assert(
      "S6b admin rail 9 域标签齐全",
      ["团队管理", "CRD 管理", "人员管理", "文件管理", "集群管理", "知识库", "模型", "自检", "配置"].every((s) => adminTexts.indexOf(s) !== -1),
      adminTexts,
    );
  }
  assert("S6 manage 零 pageerror (" + theme + ")", errs.length === 0, errs.join("; ").slice(0, 300));
  await ctx.close();
}

// ── kb page：三态探测 + 窄屏 ──
for (const probe of ["503", "404", "200"]) {
  const { ctx, page, errs } = await openPage("kb", 1440, 900, "light", "zh", { probe: probe });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SHOT_DIR, shotName("kb", 1440, "light", "zh", probe)), fullPage: true });
  const bodyText = await page.textContent("#root");
  const modals = await page.locator(".ant-modal").count();
  assert("S8 kb probe=" + probe + " 无错误弹窗", modals === 0, "modals=" + modals);
  if (probe === "503") assert("S8 503 → 未接线标签", bodyText.indexOf("Knowledge API 未接线（索引器待接入）") !== -1, bodyText.slice(0, 300));
  if (probe === "404") assert("S9 404 → 未部署标签", bodyText.indexOf("Knowledge API 未部署") !== -1, bodyText.slice(0, 300));
  if (probe === "200") assert("S10 200 → 无标签（available）", bodyText.indexOf("未接线") === -1 && bodyText.indexOf("未部署") === -1, bodyText.slice(0, 300));
  assert("S8 kb 零 pageerror (probe=" + probe + ")", errs.length === 0, errs.join("; ").slice(0, 300));
  await ctx.close();
}
{
  const { ctx, page, errs } = await openPage("kb", 390, 844, "light", "zh", { probe: "503" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOT_DIR, shotName("kb", 390, "light", "zh", "503")) });
  const bodyText = await page.textContent("#root");
  assert("S8 390 窄屏未接线标签", bodyText.indexOf("Knowledge API 未接线（索引器待接入）") !== -1, bodyText.slice(0, 300));
  assert("S8 kb 390 零 pageerror", errs.length === 0, errs.join("; ").slice(0, 300));
  await ctx.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log("----");
console.log("TOTAL " + results.length + "  FAIL " + failed);
console.log("SHOTS -> " + SHOT_DIR);
server.close();
await browser.close();
if (failed > 0) process.exit(1);

