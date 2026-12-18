// Model resolution for the unified model selector.
//
// Pure projection of the Higress alias layer: can request alias `model` be
// resolved by a configured route to a provider/target model?  The selector
// must stay honest about models that are only "in use" or local (no gateway
// route); it must not imply a route exists when it does not.

import type { LlmProviderLite, ModelSelectionOption } from "../modelCatalog.ts";

export type ModelGatewayStatus = "none" | "binding" | "builtin" | "unresolved";

export interface ModelGatewayResolution {
  status: ModelGatewayStatus;
  routeName?: string;
  providerName?: string;
  targetModel?: string;
  available?: boolean;
  conflict?: boolean;
  providerType?: string;
  providerProtocol?: string;
  /** Model id is listed as in use (Worker/Manager spec or model-access catalog). */
  inUse: boolean;
}

export interface ModelGatewayResolutionInput {
  model: string;
  provider?: string;
  gatewayOptions: ModelSelectionOption[];
  providers: LlmProviderLite[];
  inUseModels?: string[];
}

/** Resolve the selected model against the loaded gateway options. */
export function resolveModelGateway(input: ModelGatewayResolutionInput): ModelGatewayResolution {
  const model = (input.model || "").trim();
  if (!model) return { status: "none", inUse: false };
  const inUse = (input.inUseModels || []).includes(model);
  const providerPref = (input.provider || "").trim();
  const configured = input.gatewayOptions.filter(
    (o) => o.alias === model && o.kind === "configured" && o.binding,
  );
  const picked =
    (providerPref
      ? configured.find((o) => o.binding?.providerName === providerPref)
      : undefined) ?? configured[0];
  if (picked?.binding) {
    const b = picked.binding;
    const provider = input.providers.find((p) => p.name === b.providerName);
    return {
      status: "binding",
      routeName: b.routeName,
      providerName: b.providerName,
      targetModel: b.targetModel,
      available: b.available,
      conflict: b.conflict,
      providerType: provider?.type,
      providerProtocol: provider?.protocol,
      inUse,
    };
  }
  if (input.gatewayOptions.some((o) => o.alias === model && o.kind === "builtin")) {
    return { status: "builtin", inUse };
  }
  const provider = providerPref
    ? input.providers.find((p) => p.name === providerPref)
    : undefined;
  return {
    status: "unresolved",
    providerName: providerPref || undefined,
    providerType: provider?.type,
    providerProtocol: provider?.protocol,
    inUse,
  };
}
