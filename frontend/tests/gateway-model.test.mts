// Gateway provider/route form contract tests (node --test; pure modules).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  CONSOLE_DISABLED_PROVIDER_TYPE_VALUES,
  PROVIDER_TYPE_VALUES,
  buildProviderRawConfigs,
  parseGatewayConsumerNames,
  parseProviderTypesEnvelope,
  extractProviderRawExtras,
  fallbackConfigWritableOf,
  isValidProviderConnectionId,
  mergeRouteUpdate,
  mergeTokenFailoverConfig,
  parseJsonRecord,
  parseMappings,
  parseModelPredicates,
  providerEndpointSummary,
  providerRequiresToken,
  routeCredentialTypes,
  sanitizeProviderForDisplay,
  stripProviderCredentialFields,
  upstreamWeightsValid,
} from "../src/lib/gatewayModel.ts";
import { resolveModelGateway } from "../src/lib/modelGatewayResolution.ts";

test("provider type fallback mirrors Console-enabled 26, hiding the 5 disabled SDK types", () => {
  assert.equal(PROVIDER_TYPE_VALUES.length, 26);
  assert.equal(new Set(PROVIDER_TYPE_VALUES).size, 26);
  assert.ok(PROVIDER_TYPE_VALUES.includes("ai360"));
  for (const t of CONSOLE_DISABLED_PROVIDER_TYPE_VALUES) {
    assert.equal(PROVIDER_TYPE_VALUES.includes(t as never), false);
  }
  assert.deepEqual([...CONSOLE_DISABLED_PROVIDER_TYPE_VALUES], [
    "hunyuan",
    "spark",
    "cloudflare",
    "deepl",
    "together-ai",
  ]);
  for (const t of ["dify", "fireworks", "galadriel", "generic", "kling", "longcat", "triton"]) {
    assert.equal(PROVIDER_TYPE_VALUES.includes(t as never), false);
  }
});

test("provider names follow the Controller model-connection contract", () => {
  assert.equal(isValidProviderConnectionId("deepseek-cloud"), true);
  assert.equal(isValidProviderConnectionId("a"), true);
  assert.equal(isValidProviderConnectionId("Has_Upper"), false);
  assert.equal(isValidProviderConnectionId("-leading"), false);
  assert.equal(isValidProviderConnectionId("a".repeat(41)), false);
});

test("mapping / model predicate text parsers keep their input contract", () => {
  assert.deepEqual(parseMappings("a=b\n ~x.*=y \n* = fallback\nbadline"), {
    a: "b",
    "~x.*": "y",
    "*": "fallback",
  });
  assert.deepEqual(parseModelPredicates("EQUAL:qwen\nPRE:claude-\nbare\nEXACT:gpt"), [
    { matchType: "EQUAL", matchValue: "qwen" },
    { matchType: "PRE", matchValue: "claude-" },
    { matchType: "EQUAL", matchValue: "bare" },
    { matchType: "EQUAL", matchValue: "gpt" },
  ]);
  assert.throws(() => parseJsonRecord("[1,2]"));
  assert.deepEqual(parseJsonRecord(""), {});
});

test("rawConfigs merge keeps unknown fields (incl. invalid pathPrefix) while managing form keys", () => {
  const original = {
    openaiCustomUrl: "https://old.example/v1",
    // pathPrefix is not a core ai-proxy field; it must survive as an unknown
    // rawConfigs key instead of being written back by a form control.
    pathPrefix: "/v1",
    providerBasePath: "/api",
    modelMapping: { old: "target-old" },
    customSettings: [{ name: "temperature", value: "0.2" }],
    qwenDomain: "https://qwen.example",
    firstByteTimeout: 30000,
  };
  const extras = extractProviderRawExtras(original);
  assert.deepEqual(Object.keys(extras).sort(), [
    "customSettings",
    "firstByteTimeout",
    "pathPrefix",
    "providerBasePath",
    "qwenDomain",
  ]);
  const merged = buildProviderRawConfigs({
    extras,
    baseUrl: "https://new.example/v1",
    modelMapping: { alias: "target" },
  });
  assert.deepEqual(merged, {
    openaiCustomUrl: "https://new.example/v1",
    modelMapping: { alias: "target" },
    customSettings: original.customSettings,
    qwenDomain: original.qwenDomain,
    firstByteTimeout: 30000,
    pathPrefix: "/v1",
    providerBasePath: "/api",
  });
  const cleared = buildProviderRawConfigs({ extras, baseUrl: "", modelMapping: {} });
  assert.deepEqual(cleared, extras);
});

test("token failover merge preserves untouched thresholds and healthCheckTimeout", () => {
  const original = {
    enabled: true,
    failureThreshold: 7,
    successThreshold: 4,
    healthCheckInterval: 9000,
    healthCheckTimeout: 15000,
    healthCheckModel: "probe-model",
  };
  const untouched = mergeTokenFailoverConfig(original, {
    enabled: true,
    failureThreshold: 7,
    successThreshold: 4,
    healthCheckInterval: 9000,
    healthCheckTimeout: 15000,
    healthCheckModel: "probe-model",
  });
  assert.deepEqual(untouched, original);
  const disabled = mergeTokenFailoverConfig(original, {
    enabled: false,
    failureThreshold: 7,
    successThreshold: 4,
    healthCheckInterval: 9000,
    healthCheckTimeout: 15000,
    healthCheckModel: "probe-model",
  });
  assert.equal(disabled?.enabled, false);
  assert.equal(disabled?.healthCheckTimeout, 15000);
  assert.equal(mergeTokenFailoverConfig(undefined, { enabled: false }), undefined);
  const emptyNew = mergeTokenFailoverConfig(undefined, {
    enabled: true,
    failureThreshold: 1,
    successThreshold: 1,
    healthCheckInterval: 5000,
    healthCheckTimeout: 10000,
  });
  assert.deepEqual(emptyNew, {
    enabled: true,
    failureThreshold: 1,
    successThreshold: 1,
    healthCheckInterval: 5000,
    healthCheckTimeout: 10000,
  });
});

test("legacy token hint is narrowed and no longer authoritative", () => {
  assert.equal(providerRequiresToken("ollama", undefined), false);
  assert.equal(providerRequiresToken("vllm", undefined), false);
  assert.equal(providerRequiresToken("openai", {}), true);
  assert.equal(providerRequiresToken("openai", { openaiCustomUrl: "https://x/v1" }), false);
  // Other rules are intentionally not copied; submission defers to gateway.
  assert.equal(providerRequiresToken("claude", { claudeCustomUrl: "https://x" }), true);
  assert.equal(providerRequiresToken("bedrock", undefined), true);
  assert.equal(providerRequiresToken("qwen", {}), true);
});

test("read-only provider details never include credentials", () => {
  const safe = sanitizeProviderForDisplay({
    name: "p",
    tokens: ["sk-secret"],
    tokenCount: 1,
    rawConfigs: {
      apiTokens: ["sk-raw"],
      awsAccessKey: "ak",
      awsSecretKey: "sk",
      vertexAuthKey: "vk",
      qwenDomain: "https://qwen.example",
    },
  });
  assert.equal("tokens" in safe, false);
  const rc = safe.rawConfigs as Record<string, unknown>;
  assert.equal("apiTokens" in rc, false);
  assert.equal("awsAccessKey" in rc, false);
  assert.equal("awsSecretKey" in rc, false);
  assert.equal("vertexAuthKey" in rc, false);
  assert.equal(rc.qwenDomain, "https://qwen.example");
});

test("route credential types preserve non-key-auth types while toggling key-auth", () => {
  const auth = { allowedCredentialTypes: ["jwt-auth", "key-auth"] };
  assert.deepEqual(routeCredentialTypes(auth, true), ["jwt-auth", "key-auth"]);
  assert.deepEqual(routeCredentialTypes(auth, false), ["jwt-auth"]);
  assert.deepEqual(routeCredentialTypes({ allowedCredentialTypes: [] }, true), ["key-auth"]);
});

test("route merge preserves unedited fields and only drops fallbackConfig when Controller forbids writes", () => {
  const original = {
    name: "r",
    version: "42",
    domains: ["api.example.com"],
    pathPredicate: { matchType: "PRE", matchValue: "/v1", caseSensitive: false },
    headerPredicates: [{ key: "x", matchType: "EQUAL", matchValue: "1" }],
    urlParamPredicates: [{ key: "q", matchType: "PRE", matchValue: "m" }],
    upstreams: [{ provider: "p1", weight: 100, modelMapping: { a: "b" } }],
    modelPredicates: [{ matchType: "EQUAL", matchValue: "old" }],
    authConfig: {
      enabled: true,
      allowedCredentialTypes: ["jwt-auth", "key-auth"],
      allowedConsumers: ["old-consumer"],
    },
    fallbackConfig: { enabled: true, upstreams: [{ provider: "backup" }] },
    cors: { allowOrigins: ["*"] },
    headerControl: { request: { add: { a: "b" } } },
    proxyNextUpstream: { attempts: 2 },
    customConfigs: { annotation: "x" },
    customLabels: { team: "t" },
  };
  const draft = {
    name: "r",
    pathValue: "/v2",
    modelPredicates: [{ matchType: "PRE", matchValue: "new-" }],
    upstreams: [{ provider: "p2", weight: 100, modelMapping: {} }],
    authEnabled: true,
    keyAuth: false,
    consumers: ["new-consumer"],
  };
  const merged = mergeRouteUpdate(original, draft);
  assert.equal(merged.name, "r");
  assert.deepEqual(merged.domains, ["api.example.com"]);
  assert.deepEqual(merged.pathPredicate, {
    matchType: "PRE",
    matchValue: "/v2",
    caseSensitive: false,
  });
  assert.deepEqual(merged.headerPredicates, original.headerPredicates);
  assert.deepEqual(merged.urlParamPredicates, original.urlParamPredicates);
  assert.deepEqual(merged.fallbackConfig, original.fallbackConfig);
  assert.deepEqual(merged.cors, original.cors);
  assert.deepEqual(merged.headerControl, original.headerControl);
  assert.deepEqual(merged.proxyNextUpstream, original.proxyNextUpstream);
  assert.deepEqual(merged.customConfigs, original.customConfigs);
  assert.deepEqual(merged.customLabels, original.customLabels);
  assert.equal(merged.version, "42");
  assert.deepEqual(merged.upstreams, draft.upstreams);
  assert.deepEqual(merged.modelPredicates, draft.modelPredicates);
  assert.deepEqual(merged.authConfig, {
    enabled: true,
    allowedCredentialTypes: ["jwt-auth"],
    allowedConsumers: ["new-consumer"],
  });
  const stripped = mergeRouteUpdate(original, draft, { fallbackConfigWritable: false });
  assert.equal("fallbackConfig" in stripped, false);
  const kept = mergeRouteUpdate(original, draft, { fallbackConfigWritable: true });
  assert.deepEqual(kept.fallbackConfig, original.fallbackConfig);
});

test("fallbackConfigWritable is read from the envelope without guessing", () => {
  assert.equal(fallbackConfigWritableOf({ fallbackConfigWritable: false }), false);
  assert.equal(fallbackConfigWritableOf({ data: { fallbackConfigWritable: true } }), true);
  assert.equal(fallbackConfigWritableOf({ success: true, data: [] }), undefined);
  assert.equal(fallbackConfigWritableOf(null), undefined);
});

test("upstream weights must total 100 even with a single upstream", () => {
  assert.equal(upstreamWeightsValid([{ weight: 100 }]), true);
  assert.equal(upstreamWeightsValid([{ weight: 50 }]), false);
  assert.equal(upstreamWeightsValid([{ weight: 40 }, { weight: 60 }]), true);
  assert.equal(upstreamWeightsValid([{ weight: "100" }]), true);
  assert.equal(upstreamWeightsValid([{ weight: 0 }]), false);
});

test("provider endpoint summary only shows explicit custom endpoints", () => {
  assert.equal(providerEndpointSummary("openai", { openaiCustomUrl: "https://x/v1" }), "https://x/v1");
  assert.equal(providerEndpointSummary("openai", {}), "");
  assert.equal(providerEndpointSummary("ollama", { ollamaServerHost: "h", ollamaServerPort: 11434 }), "h:11434");
  assert.equal(providerEndpointSummary("vllm", { vllmCustomUrls: ["http://v"] }), "http://v");
  assert.equal(providerEndpointSummary("deepseek", {}), "");
  assert.equal(providerEndpointSummary("unknown", {}), "");
});


test("consumer list parser extracts unique names from Controller/Console shapes", () => {
  assert.deepEqual(parseGatewayConsumerNames([{ name: "a" }, { name: "a" }, "b", null]), ["a", "b"]);
  assert.deepEqual(parseGatewayConsumerNames({ data: [{ name: "c" }] }), ["c"]);
  assert.deepEqual(parseGatewayConsumerNames({ consumers: ["d"] }), ["d"]);
  assert.deepEqual(parseGatewayConsumerNames({ nope: 1 }), []);
});

test("provider credentials are stripped before caching (tokens/apiTokens and cloud keys)", () => {
  const raw = {
    available: true,
    data: {
      success: true,
      data: [
        {
          name: "p1",
          tokens: ["sk-secret"],
          tokenCount: 1,
          rawConfigs: {
            apiTokens: ["sk-raw"],
            awsAccessKey: "ak",
            awsSecretKey: "sk",
            vertexAuthKey: "vk",
            qwenDomain: "https://qwen.example",
          },
        },
      ],
    },
  };
  const safe = stripProviderCredentialFields(raw);
  const p = safe.data.data[0];
  assert.equal("tokens" in p, false);
  assert.equal(p.tokenCount, 1);
  assert.equal("apiTokens" in p.rawConfigs, false);
  assert.equal("awsAccessKey" in p.rawConfigs, false);
  assert.equal("awsSecretKey" in p.rawConfigs, false);
  assert.equal("vertexAuthKey" in p.rawConfigs, false);
  assert.equal(p.rawConfigs.qwenDomain, "https://qwen.example");
});

test("provider-types schema envelope parser handles feature-detect shapes", () => {
  assert.deepEqual(
    parseProviderTypesEnvelope({
      available: true,
      source: "console",
      data: { data: [{ value: "openai", label: "OpenAI" }, { type: "qwen", enabled: false }] },
    }),
    {
      available: true,
      types: [
        { value: "openai", label: "OpenAI" },
        { value: "qwen", enabled: false },
      ],
      source: "console",
    },
  );
  assert.equal(parseProviderTypesEnvelope({ available: false, data: null }).available, false);
  assert.equal(parseProviderTypesEnvelope({ available: true, data: [] }).available, false);
  assert.equal(parseProviderTypesEnvelope({ available: true, data: { data: ["ollama"] } }).types[0].value, "ollama");
});


test("gateway API wires 60s consumer cache, token stripping and schema feature-detect", () => {
  const src = readFileSync(
    new URL("../src/api/domains/gateway.ts", import.meta.url),
    "utf8",
  );
  assert.match(src, /"gateway\/consumers",\s*\n?\s*60_000/);
  assert.match(src, /stripProviderCredentialFields\(/);
  assert.match(src, /"gateway\/provider-types"/);
  assert.match(src, /15 \* 60 \* 1000/);
  assert.match(src, /ai-provider-types/);
});

test("provider modal feature-detects remote types, falls back locally, and has no pathPrefix control", () => {
  const src = readFileSync(
    new URL("../src/GatewayCreateModals.tsx", import.meta.url),
    "utf8",
  );
  assert.match(src, /fetchGatewayProviderTypes\(\)/);
  assert.match(src, /remoteProviderTypes/);
  assert.match(src, /PROVIDER_TYPE_OPTIONS/);
  assert.match(src, /providerBasePath/);
  assert.doesNotMatch(src, /pathPrefix/);
});
test("model gateway resolution reports binding, builtin, unresolved and in-use", () => {
  const options = [
    {
      alias: "qwen-alias",
      kind: "configured" as const,
      binding: {
        requestModelAlias: "qwen-alias",
        routeName: "route-1",
        providerName: "higress",
        targetModel: "qwen",
        available: true,
        conflict: false,
      },
    },
    { alias: "gpt-5.4", kind: "builtin" as const },
  ];
  const providers = [{ name: "higress", type: "openai", protocol: "openai/v1" }];
  const binding = resolveModelGateway({
    model: "qwen-alias",
    provider: "higress",
    gatewayOptions: options,
    providers,
    inUseModels: ["qwen-alias"],
  });
  assert.equal(binding.status, "binding");
  assert.equal(binding.routeName, "route-1");
  assert.equal(binding.providerType, "openai");
  assert.equal(binding.inUse, true);
  assert.equal(
    resolveModelGateway({ model: "gpt-5.4", gatewayOptions: options, providers }).status,
    "builtin",
  );
  const unresolved = resolveModelGateway({
    model: "local-model",
    gatewayOptions: options,
    providers,
    inUseModels: ["local-model"],
  });
  assert.equal(unresolved.status, "unresolved");
  assert.equal(unresolved.inUse, true);
  assert.equal(
    resolveModelGateway({ model: "", gatewayOptions: options, providers }).status,
    "none",
  );
});
