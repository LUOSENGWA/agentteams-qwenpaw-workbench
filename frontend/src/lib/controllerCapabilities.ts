/**
 * Controller capability probes (pure layer).
 *
 * New workbench features depend on controller routes that older controllers do
 * not register. The workbench detects route presence by probing through the
 * controller proxy; it never gates on a version number. Results are cached and
 * re-probed when the config revision changes.
 *
 * Classification rules (honest degradation):
 * - A route that is definitively absent hides the new feature.
 * - 401/403/5xx/network errors must not hide a feature that may be supported;
 *   they leave the capability unknown (which keeps the existing UI visible).
 * - Knowledge service: 404/405 = unsupported, every other status = supported.
 * - External agent APIs: 404 = unsupported; 405 (route exists, no list method
 *   yet) and 200 = supported; 401/403/network stay unknown/visible.
 */

export type ControllerCapabilityState = "unknown" | "supported" | "unsupported";

export interface ControllerCapabilities {
  /** GET /api/v1/knowledge/scopes — knowledge page (0.5.2-beta9.288+). */
  knowledgeService: ControllerCapabilityState;
  /** GET /api/v1/agents — external agents / join entry (0.5.2-beta9.290+). */
  externalAgentApis: ControllerCapabilityState;
}

export const UNKNOWN_CONTROLLER_CAPABILITIES: ControllerCapabilities = {
  knowledgeService: "unknown",
  externalAgentApis: "unknown",
};

/** Probe classification for the knowledge service route. */
export function classifyKnowledgeServiceProbe(
  status: number | null | undefined,
): ControllerCapabilityState {
  if (status === 404 || status === 405) return "unsupported";
  if (status == null) return "unknown";
  return "supported";
}

/** Probe classification for the external-agent API route family.
 *  Only 200 and 405 prove the route exists (405 = route exists, no GET list
 *  handler yet; #1811 registers POST /agents and GET /agents/{id}); 404 proves
 *  it is absent. Auth/5xx/network stay unknown so the UI keeps the feature
 *  visible without pretending the route was confirmed. */
export function classifyExternalAgentsProbe(
  status: number | null | undefined,
): ControllerCapabilityState {
  if (status === 404) return "unsupported";
  if (status === 200 || status === 405) return "supported";
  return "unknown";
}

/**
 * Classify the workbench backend's `{available, reason}` downgrade shape
 * (used by worker DSH endpoints): only a controller 404 mapped to
 * `reason:"controller_too_old"` is definitive; no_token/fetch_failed and
 * transport errors stay unknown so the panel is not hidden by accident.
 */
export function classifyDshEndpointAvailability(
  result: { available?: boolean; reason?: string } | null | undefined,
): ControllerCapabilityState {
  if (!result) return "unknown";
  if (result.available === true) return "supported";
  if (result.available === false && result.reason === "controller_too_old") {
    return "unsupported";
  }
  return "unknown";
}

/** Merge a fresh probe over the previous result without letting unknown erase
 *  a previously known answer (network/auth flake must not flip hidden UI). */
export function mergeControllerCapabilityProbe(
  prev: ControllerCapabilities,
  next: ControllerCapabilities,
): ControllerCapabilities {
  return {
    knowledgeService:
      next.knowledgeService === "unknown"
        ? prev.knowledgeService
        : next.knowledgeService,
    externalAgentApis:
      next.externalAgentApis === "unknown"
        ? prev.externalAgentApis
        : next.externalAgentApis,
  };
}

export interface ControllerAuthFingerprint {
  state?: string;
  name?: string;
  permissionLevel?: number;
  admin?: boolean;
  controllerTokenConfigured?: boolean;
}

/** Stable auth fingerprint used in the probe cache key (changes on login /
 *  identity change → re-probe even if the config revision is unchanged). */
export function controllerCapabilityAuthKey(
  auth: ControllerAuthFingerprint | null | undefined,
): string {
  if (!auth) return "";
  return [
    auth.state ?? "",
    auth.name ?? "",
    String(auth.permissionLevel ?? ""),
    auth.admin ? "admin" : "",
    auth.controllerTokenConfigured ? "token" : "",
  ].join("|");
}

/** Probe cache key: config revision + auth fingerprint. */
export function controllerCapabilityCacheKey(
  configRev: string | null | undefined,
  auth: ControllerAuthFingerprint | null | undefined,
): string {
  return `${configRev ?? ""}|${controllerCapabilityAuthKey(auth)}`;
}

/** Probe once config and the controller-auth probe are both settled. A
 *  "none"/unreachable auth result is still a settled answer: a definite 404/405
 *  proves route absence, while 401/403/network stay non-hiding. Probing again
 *  after login is driven by the auth fingerprint in the cache key. */
export function shouldProbeControllerCapabilities(
  configLoadState: string,
  auth: ControllerAuthFingerprint | null | undefined,
): boolean {
  return configLoadState === "ready" && auth != null;
}

/** Whether a manage section is a new feature that the controller lacks. */
export function isManageSectionHiddenByCapabilities(
  section: string,
  capabilities: ControllerCapabilities | null | undefined,
): boolean {
  if (!capabilities) return false;
  if (section === "knowledge") return capabilities.knowledgeService === "unsupported";
  if (section === "external") return capabilities.externalAgentApis === "unsupported";
  return false;
}

/** Hidden manage sections fall back to the compatible team section. */
export function gateManageSection(
  section: string,
  capabilities: ControllerCapabilities | null | undefined,
): string {
  return isManageSectionHiddenByCapabilities(section, capabilities)
    ? "team"
    : section;
}

/** The join/onboarding top-level tab follows the external-agent capability. */
export function isTopLevelTabHiddenByCapabilities(
  tab: string,
  capabilities: ControllerCapabilities | null | undefined,
): boolean {
  return tab === "join" && capabilities?.externalAgentApis === "unsupported";
}

/** Hidden top-level tabs fall back to home. */
export function gateTopLevelTab(
  tab: string,
  capabilities: ControllerCapabilities | null | undefined,
): string {
  return isTopLevelTabHiddenByCapabilities(tab, capabilities) ? "home" : tab;
}
