// Renderer tests for the unified DSH field editor (enum/union/number/required/
// apply labels and legacy fallback). The components use the host-provided
// React/antd, so we bundle the TSX with esbuild, shim window.QwenPaw.host with
// minimal antd stubs, and render with react-dom/server (effects don't run).
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const here = path.dirname(fileURLToPath(import.meta.url));
const E = React.createElement;
const json = (value: unknown): string => JSON.stringify(value ?? null);

const Input = Object.assign(
  (p: Record<string, unknown>) =>
    E("input", {
      "data-stub": "text",
      "data-value": String(p.value ?? ""),
      readOnly: true,
    }),
  {
    TextArea: (p: Record<string, unknown>) =>
      E("textarea", {
        "data-stub": "json",
        "data-value": String(p.value ?? ""),
        readOnly: true,
      }),
  },
);

const antd = {
  Select: (p: Record<string, unknown>) =>
    E("span", {
      "data-stub": "select",
      "data-value": json(p.value),
      "data-options": json(
        ((p.options as Array<{ label: unknown }>) ?? []).map((o) => o.label),
      ),
    }),
  Switch: (p: Record<string, unknown>) =>
    E("span", {
      "data-stub": "switch",
      "data-checked": p.checked === true,
    }),
  InputNumber: (p: Record<string, unknown>) =>
    E("input", {
      "data-stub": "number",
      "data-value": String(p.value ?? ""),
      "data-min": String(p.min ?? ""),
      "data-max": String(p.max ?? ""),
      "data-step": String(p.step ?? ""),
      readOnly: true,
    }),
  Input,
  Tag: (p: Record<string, unknown>) =>
    E("span", { "data-stub": "tag", "data-color": String(p.color ?? "") }, p.children as never),
  Button: (p: Record<string, unknown>) =>
    E("button", { "data-stub": "button", type: "button" }, p.children as never),
  Alert: (p: Record<string, unknown>) =>
    E("div", { "data-stub": "alert" }, p.message as never),
  message: { success: () => undefined, error: () => undefined, warning: () => undefined },
};

function installHost(): void {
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

async function loadComponent(rel: string, tmp: string, name: string) {
  const entry = path.join(here, "..", rel);
  const outfile = path.join(tmp, `${name}.mjs`);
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

test("unified field renderer: enum/union/number/required/apply labels + legacy fallback", async () => {
  installHost();
  const tmp = mkdtempSync(path.join(tmpdir(), "dsh-field-renderer-"));
  try {
    const Editor = await loadComponent(
      "src/components/DshEntryFieldEditor.tsx",
      tmp,
      "entry-editor",
    );
    const entry = {
      id: "tool-subagent",
      applies: "next-turn",
      fields: ["approval", "maxDepth", "count", "enabled", "label", "providers", "flag"],
      types: {
        approval: "string",
        maxDepth: "integer",
        count: "integer",
        enabled: "boolean",
        label: "string",
        providers: "object",
        flag: "boolean",
      },
      required: ["approval"],
      field_meta: {
        approval: {
          type: "string",
          enum: ["ask", "never"],
          required: true,
          description: "Approval policy",
        },
        maxDepth: {
          type: "integer",
          nullable: true,
          minimum: 0,
          maximum: 100,
          union: [
            { type: "integer", minimum: 0, maximum: 100 },
            { type: "string", const: "provider-managed" },
          ],
        },
        count: { type: "integer", minimum: 1, exclusiveMaximum: 10 },
        enabled: { type: "boolean" },
        label: { type: "string", pattern: "^[a-z]+$" },
        providers: {
          type: "object",
          properties: {
            openai: {
              type: "string",
              enum: ["openai-completions", "openai-responses"],
              description: "wire protocol",
            },
          },
        },
        flag: { type: "boolean", nullable: true },
      },
    };
    const draft = {
      values: {
        approval: "ask",
        maxDepth: "provider-managed",
        count: 3,
        enabled: true,
        label: "x",
        flag: null,
      },
      json: { providers: '{"openai":"openai-completions"}' },
    };
    const html = renderToStaticMarkup(
      E(Editor, {
        entry,
        fields: entry.fields,
        draft,
        onChange: () => undefined,
      }) as never,
    );
    const decoded = html.replace(/&quot;/g, '"');
    assert.match(html, /data-stub="select"/);
    assert.match(decoded, /"ask","never"/);
    assert.match(decoded, /"integer","provider-managed"/);
    assert.match(html, /data-stub="number" data-value="3" data-min="1" data-max="10"/);
    assert.match(html, /data-stub="switch" data-checked="true"/);
    assert.match(html, /必填/);
    assert.match(html, /下一轮生效/);
    assert.match(html, /Approval policy/);
    assert.match(html, /匹配模式：\^\[a-z\]\+\$/);
    assert.match(html, /设为 null（使用默认值）/);
    assert.match(html, /null（使用默认值）/);
    assert.match(html, /嵌套结构/);
    assert.match(html, /openai:/);
    assert.match(html, /data-stub="json"/);

    // Legacy surface without field_meta: type-driven fallback controls.
    const legacyEntry = {
      id: "legacy",
      fields: ["label", "enabled", "count", "payload"],
      types: { label: "string", enabled: "boolean", count: "integer", payload: "object" },
    };
    const legacyDraft = {
      values: { label: "plain", enabled: false, count: 2 },
      json: { payload: '{"a":1}' },
    };
    const legacyHtml = renderToStaticMarkup(
      E(Editor, {
        entry: legacyEntry,
        fields: legacyEntry.fields,
        draft: legacyDraft,
        onChange: () => undefined,
      }) as never,
    );
    assert.match(legacyHtml, /data-stub="text" data-value="plain"/);
    assert.match(legacyHtml, /data-stub="switch"/);
    assert.match(legacyHtml, /data-stub="number" data-value="2"/);
    assert.match(legacyHtml, /data-stub="json"/);
    assert.doesNotMatch(legacyHtml, /data-stub="select"/);

    // Plugin manifest configSchema uses the same renderer (enum + bounds).
    const PluginForm = await loadComponent(
      "src/components/DshPluginConfigForm.tsx",
      tmp,
      "plugin-form",
    );
    const pluginHtml = renderToStaticMarkup(
      E(PluginForm, {
        schema: {
          type: "object",
          required: ["api"],
          properties: {
            api: { type: "string", enum: ["openai-completions", "openai-responses"] },
            port: { type: "integer", minimum: 1, maximum: 65535, default: 8080 },
          },
        },
        value: { api: "openai-completions", port: 8080 },
        onChange: () => undefined,
      }) as never,
    );
    const pluginDecoded = pluginHtml.replace(/&quot;/g, '"');
    assert.match(pluginHtml, /data-stub="select"/);
    assert.match(pluginDecoded, /"openai-completions","openai-responses"/);
    assert.match(pluginHtml, /data-stub="number" data-value="8080" data-min="1" data-max="65535"/);
    assert.match(pluginHtml, /必填/);

    // The old duplicated controls are gone: both forms share one renderer.
    const entrySource = readFileSync(path.join(here, "..", "src/components/DshEntryFieldEditor.tsx"), "utf8");
    const pluginSource = readFileSync(path.join(here, "..", "src/components/DshPluginConfigForm.tsx"), "utf8");
    assert.match(entrySource, /DshSchemaFieldEditor/);
    assert.match(pluginSource, /DshSchemaFieldEditor/);
    assert.doesNotMatch(pluginSource, /function FieldInput/);
    assert.doesNotMatch(pluginSource, /antd\.InputNumber|antd\.Switch/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
