// SSR rendering contract for the user-facing Join/Onboarding tab:
// password token input, bound identity, unbound/revoked states, task
// placeholder, and zero secret leakage into the rendered markup.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const here = path.dirname(fileURLToPath(import.meta.url));
const E = React.createElement;

function installHost(): void {
  (globalThis as Record<string, unknown>).window = {
    innerWidth: 1200,
    innerHeight: 900,
    QwenPaw: {
      host: {
        kind: "server",
        React,
        antd: {},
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

async function loadComponent(tmp: string) {
  const entry = path.join(here, "..", "src/components/JoinSection.tsx");
  const outfile = path.join(tmp, "join-section.mjs");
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

test("JoinSection SSR: bound identity, password input, task placeholder, no secrets", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "join-section-renderer-"));
  try {
    const JoinSection = await loadComponent(tmp);
    const boundStatus = {
      bound: true,
      state: "bound",
      agent: {
        id: "ext-probe",
        name: "ext-probe",
        team: "probe-team",
        role: "assistant",
      },
      team: "probe-team",
      role: "assistant",
      matrix: {
        userId: "@ext-probe:mock.local",
        homeserverUrl: "https://mock.local",
        accessToken: "ACCESS-SECRET-RENDER",
        password: "PASSWORD-SECRET-RENDER",
      },
      bindingToken: "BINDING-SECRET-RENDER",
      rooms: ["!probe:mock.local"],
      expiresAt: "2027-01-01T00:00:00Z",
    };
    const html = renderToStaticMarkup(
      E(JoinSection, { initialStatus: boundStatus }) as never,
    );
    assert.match(html, /data-join-token="1"/);
    assert.match(html, /type="password"/);
    assert.match(html, /data-join-state="bound"/);
    assert.match(html, /已绑定/);
    assert.match(html, /ext-probe/);
    assert.match(html, /probe-team/);
    assert.match(html, /assistant/);
    assert.match(html, /@ext-probe:mock\.local/);
    assert.match(html, /https:\/\/mock\.local/);
    assert.match(html, /团队与任务/);
    assert.match(html, /助手任务\/进度接口尚未就绪/);
    assert.match(html, /解除绑定（撤销）/);
    for (const secret of [
      "ACCESS-SECRET-RENDER",
      "PASSWORD-SECRET-RENDER",
      "BINDING-SECRET-RENDER",
    ]) {
      assert.equal(html.includes(secret), false, secret);
    }
    // The token input must not carry any value in SSR.
    assert.match(html, /value=""/);

    const unboundHtml = renderToStaticMarkup(
      E(JoinSection, {
        initialStatus: { bound: false, reason: "no_local_binding", state: "unbound" },
      }) as never,
    );
    assert.match(unboundHtml, /data-join-state="unbound"/);
    assert.match(unboundHtml, /未绑定/);
    assert.doesNotMatch(unboundHtml, /data-join-identity="1"/);

    const revokedHtml = renderToStaticMarkup(
      E(JoinSection, {
        initialStatus: { bound: false, reason: "no_local_binding", state: "revoked" },
      }) as never,
    );
    assert.match(revokedHtml, /data-join-state="revoked"/);
    assert.match(revokedHtml, /已撤销/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
