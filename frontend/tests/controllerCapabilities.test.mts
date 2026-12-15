// Controller capability probes + gating tests (node --test; Node type stripping).
// Pure classification rules plus source wiring and an SSR render of ManageRail.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  UNKNOWN_CONTROLLER_CAPABILITIES,
  classifyDshEndpointAvailability,
  classifyExternalAgentsProbe,
  classifyKnowledgeServiceProbe,
  controllerCapabilityCacheKey,
  gateManageSection,
  gateTopLevelTab,
  isManageSectionHiddenByCapabilities,
  isTopLevelTabHiddenByCapabilities,
  mergeControllerCapabilityProbe,
  shouldProbeControllerCapabilities,
} from "../src/lib/controllerCapabilities.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (rel: string) => readFileSync(path.join(here, "..", "src", rel), "utf8");
const E = React.createElement;

test("knowledge probe: 404/405 unsupported, other statuses supported, network unknown", () => {
  assert.equal(classifyKnowledgeServiceProbe(404), "unsupported");
  assert.equal(classifyKnowledgeServiceProbe(405), "unsupported");
  for (const status of [200, 401, 403, 500, 503]) {
    assert.equal(classifyKnowledgeServiceProbe(status), "supported", String(status));
  }
  assert.equal(classifyKnowledgeServiceProbe(null), "unknown");
  assert.equal(classifyKnowledgeServiceProbe(undefined), "unknown");
});

test("external agent probe: 404 unsupported, 405/200 supported, auth/5xx/network unknown", () => {
  assert.equal(classifyExternalAgentsProbe(404), "unsupported");
  assert.equal(classifyExternalAgentsProbe(405), "supported");
  assert.equal(classifyExternalAgentsProbe(200), "supported");
  for (const status of [401, 403, 500, 503]) {
    assert.equal(classifyExternalAgentsProbe(status), "unknown", String(status));
  }
  assert.equal(classifyExternalAgentsProbe(null), "unknown");
  assert.equal(classifyExternalAgentsProbe(undefined), "unknown");
});

test("DSH endpoint availability: only controller_too_old is definitive", () => {
  assert.equal(classifyDshEndpointAvailability({ available: true }), "supported");
  assert.equal(
    classifyDshEndpointAvailability({
      available: false,
      reason: "controller_too_old",
    }),
    "unsupported",
  );
  for (const result of [
    { available: false, reason: "no_token" },
    { available: false, reason: "fetch_failed" },
    { available: false },
    {},
    null,
    undefined,
  ]) {
    assert.equal(classifyDshEndpointAvailability(result), "unknown");
  }
});

test("unknown probe results never erase a known capability", () => {
  const supported = { knowledgeService: "supported", externalAgentApis: "supported" } as const;
  const unknown = UNKNOWN_CONTROLLER_CAPABILITIES;
  assert.deepEqual(mergeControllerCapabilityProbe(supported, unknown), supported);
  const unsupported = {
    knowledgeService: "unsupported",
    externalAgentApis: "unsupported",
  } as const;
  assert.deepEqual(
    mergeControllerCapabilityProbe(unsupported, unknown),
    unsupported,
  );
  assert.deepEqual(
    mergeControllerCapabilityProbe(unknown, {
      knowledgeService: "unsupported",
      externalAgentApis: "unknown",
    }),
    { knowledgeService: "unsupported", externalAgentApis: "unknown" },
  );
});

test("cache key changes on config_rev and auth identity; probe only when ready", () => {
  const auth = { state: "matrix_l1", name: "admin", permissionLevel: 1, admin: true };
  const k1 = controllerCapabilityCacheKey("rev-1", auth);
  assert.equal(k1, controllerCapabilityCacheKey("rev-1", { ...auth }));
  assert.notEqual(k1, controllerCapabilityCacheKey("rev-2", auth));
  assert.notEqual(
    k1,
    controllerCapabilityCacheKey("rev-1", { ...auth, name: "other" }),
  );
  assert.equal(shouldProbeControllerCapabilities("loading", auth), false);
  assert.equal(shouldProbeControllerCapabilities("ready", null), false);
  // A settled "none" auth result still allows probing: only a definite
  // 404/405 hides, auth/network uncertainty never does.
  assert.equal(
    shouldProbeControllerCapabilities("ready", { state: "none" }),
    true,
  );
  assert.equal(shouldProbeControllerCapabilities("ready", auth), true);
});

test("capability gating hides knowledge/external and join on unsupported controllers", () => {
  const knowledgeOff = {
    knowledgeService: "unsupported",
    externalAgentApis: "supported",
  } as const;
  assert.equal(isManageSectionHiddenByCapabilities("knowledge", knowledgeOff), true);
  assert.equal(isManageSectionHiddenByCapabilities("external", knowledgeOff), false);
  assert.equal(gateManageSection("knowledge", knowledgeOff), "team");
  assert.equal(gateManageSection("team", knowledgeOff), "team");
  assert.equal(isTopLevelTabHiddenByCapabilities("join", knowledgeOff), false);

  const externalOff = {
    knowledgeService: "supported",
    externalAgentApis: "unsupported",
  } as const;
  assert.equal(isManageSectionHiddenByCapabilities("external", externalOff), true);
  assert.equal(gateManageSection("external", externalOff), "team");
  assert.equal(isTopLevelTabHiddenByCapabilities("join", externalOff), true);
  assert.equal(gateTopLevelTab("join", externalOff), "home");
  assert.equal(gateTopLevelTab("home", externalOff), "home");

  // Unknown/supported must keep new features visible (auth/network flake).
  for (const state of ["unknown", "supported"] as const) {
    const caps = { knowledgeService: state, externalAgentApis: state } as const;
    assert.equal(isManageSectionHiddenByCapabilities("knowledge", caps), false);
    assert.equal(isManageSectionHiddenByCapabilities("external", caps), false);
    assert.equal(isTopLevelTabHiddenByCapabilities("join", caps), false);
    assert.equal(gateManageSection("knowledge", caps), "knowledge");
    assert.equal(gateTopLevelTab("join", caps), "join");
  }
});

test("source wiring: probes run when ready, re-probe on config_rev, cache keyed", () => {
  const api = src("api/domains/capabilities.ts");
  assert.match(api, /\/agentteams-proxy\/controller\/api\/v1\/knowledge\/scopes/);
  assert.match(api, /\/agentteams-proxy\/controller\/api\/v1\/agents/);
  assert.match(api, /capabilityCache/);
  assert.match(api, /value\.knowledgeService !== "unknown"/);
  assert.doesNotMatch(api, /\/agentteams-proxy\/kb\//);

  const data = src("WorkbenchPageData.ts");
  assert.match(data, /probeControllerCapabilities\(/);
  assert.match(data, /controllerCapabilityCacheKey\(/);
  assert.match(data, /shouldProbeControllerCapabilities\(/);
  assert.match(data, /config\?\.config_rev/);
  assert.match(data, /mergeControllerCapabilityProbe\(/);

  const page = src("WorkbenchPage.tsx");
  assert.match(page, /controllerCapabilities=\{controllerCapabilities\}/);
  assert.match(page, /isTopLevelTabHiddenByCapabilities\("join", controllerCapabilities\)/);
  assert.match(page, /children: <JoinSection \/>/);
  assert.match(page, /gateTopLevelTab\(tab, controllerCapabilities\)/);
  assert.match(page, /gateManageSection\(s, controllerCapabilities\)/);
  assert.match(page, /knowledgeAvailable=/);

  const rail = src("manage/ManageRail.tsx");
  assert.match(rail, /isManageSectionHiddenByCapabilities\(item\.key, capabilities\)/);

  const manage = src("manage/ManagePage.tsx");
  assert.match(manage, /gateManageSection\(\s*requestedSection,\s*controllerCapabilities/);
  assert.match(manage, /gateManageSection\(\s*s,\s*controllerCapabilities/);
  assert.match(manage, /capabilities=\{controllerCapabilities\}/);

  const quick = src("components/MobileQuickBar.tsx");
  assert.match(quick, /hiddenKeys/);
  assert.match(quick, /QUICK_BAR_ITEMS\.filter\(\(item\) => !hidden\.has\(item\.key\)\)/);

  const home = src("components/HomePage.tsx");
  assert.match(home, /knowledgeAvailable\?: boolean/);
  assert.match(home, /\{knowledgeAvailable \? \(/);
});

test("source wiring: DSH plugin panel hides plugin inventory but keeps entry-surface config", () => {
  const cards = src("manage/ResourceCards.tsx");
  assert.match(cards, /probeWorkerDshCapabilities\(worker\.name\)/);
  assert.match(cards, /featuresOnly=\{dshPluginsUnsupported\}/);
  assert.match(cards, /dshPluginsUnsupported && dshEntrySurfaceUnsupported/);
  assert.match(cards, /tr\("DSH 功能配置"\)/);

  const panel = src("components/WorkerDshPluginsPanel.tsx");
  assert.match(panel, /featuresOnly\?: boolean/);
  assert.match(panel, /featuresOnly \? tr\("DSH 功能配置"\) : tr\("Worker 插件（DSH）"\)/);
  assert.match(
    panel,
    /!featuresOnly &&[\s\S]*?unavailable &&[\s\S]*?data &&[\s\S]*?data\.reason !== "controller_too_old"/,
  );
  assert.match(panel, /<WorkerDshFeaturesSection/);
  assert.doesNotMatch(panel, /featuresOnly[^}]*WorkerDshFeaturesSection/);

  const api = src("api/domains/capabilities.ts");
  assert.match(api, /probeWorkerDshCapabilities/);
  assert.match(api, /classifyDshEndpointAvailability/);
});

// ── SSR: ManageRail rows really disappear (not just helper logic) ─────────
function installHost(): void {
  const antd = {
    message: { success() {}, error() {}, warning() {}, info() {} },
  };
  (globalThis as Record<string, unknown>).window = {
    innerWidth: 1200,
    innerHeight: 900,
    QwenPaw: {
      host: {
        kind: "server",
        React,
        antd,
        antdIcons: {},
        useLocale: () => "zh",
        useTheme: () => "light",
        fetch: async () => ({
          ok: true,
          status: 200,
          json: async () => ({}),
          text: async () => "",
        }),
        getApiUrl: (p: string) => p,
        getApiToken: () => "",
      },
    },
  };
}

async function loadRail(tmp: string) {
  const entry = path.join(here, "..", "src/manage/ManageRail.tsx");
  const outfile = path.join(tmp, "manage-rail.mjs");
  buildSync({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile,
    jsx: "transform",
    logLevel: "silent",
  });
  const mod = (await import(pathToFileURL(outfile).href)) as {
    default: (props: Record<string, unknown>) => unknown;
  };
  return mod.default;
}

test("ManageRail SSR hides 知识库 / 外部 Agent on an old controller", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "controller-caps-"));
  try {
    const Rail = await loadRail(tmp);
    const oldHtml = renderToStaticMarkup(
      E(Rail, {
        section: "team",
        onSelect: () => {},
        isAdmin: true,
        capabilities: {
          knowledgeService: "unsupported",
          externalAgentApis: "unsupported",
        },
      }) as never,
    );
    assert.doesNotMatch(oldHtml, /知识库/);
    assert.doesNotMatch(oldHtml, /外部 Agent/);
    assert.match(oldHtml, /团队管理/);
    assert.match(oldHtml, /文件管理/);

    const newHtml = renderToStaticMarkup(
      E(Rail, {
        section: "team",
        onSelect: () => {},
        isAdmin: true,
        capabilities: {
          knowledgeService: "supported",
          externalAgentApis: "supported",
        },
      }) as never,
    );
    assert.match(newHtml, /知识库/);
    assert.match(newHtml, /外部 Agent/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
