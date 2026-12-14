// Apply-contract helpers for the DSH dynamic entry surface and plugin config
// writes. New controllers emit `applies: "next-turn"|"restart"` on entries and
// write responses; older controllers only emitted a hardcoded
// `restartRequired: true` for DSH profile-patch writes (profiles are re-read
// at the next DSH process start, so that old flag was not truthful). Explicit
// `applies` from the controller stays authoritative; when it is absent we use
// the DSH entry/plugin-config contract (next-turn) rather than the stale flag.

export type DshApply = "next-turn" | "restart";

type ApplyCarrier = {
  applies?: unknown;
  restartRequired?: unknown;
  restart_required?: unknown;
} | null | undefined;

export function normalizeDshApply(value: unknown): DshApply | undefined {
  return value === "next-turn" || value === "restart" ? value : undefined;
}

/** Apply kind of a surface entry (fallback: DSH entries are next-turn). */
export function dshEntryApply(entry: { applies?: unknown } | null | undefined): DshApply {
  return normalizeDshApply(entry?.applies) ?? "next-turn";
}

/** Apply kind after a PUT: prefer the write response's explicit `applies`,
 * then the entry's surface `applies`. Legacy `restartRequired=true` without
 * `applies` is deliberately not trusted for DSH profile-patch writes. */
export function resolveDshEntryApply(
  entry: { applies?: unknown } | null | undefined,
  response: ApplyCarrier,
): DshApply {
  return (
    normalizeDshApply(response?.applies) ??
    normalizeDshApply(entry?.applies) ??
    "next-turn"
  );
}

/** Plugin config PUT (`dsh-plugins/config`) uses the same profile patch. */
export function resolveDshPluginConfigApply(response: ApplyCarrier): DshApply {
  return normalizeDshApply(response?.applies) ?? "next-turn";
}

export function dshApplyLabelKey(apply: DshApply): "下一轮生效" | "需重启" {
  return apply === "restart" ? "需重启" : "下一轮生效";
}
