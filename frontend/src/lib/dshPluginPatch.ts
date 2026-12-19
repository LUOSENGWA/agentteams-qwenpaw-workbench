// DSH profile patch/disable layer helper: the controller writes disable
// overrides as `{id, disabled: true}` entries and removes them on enable.
// The plugin inventory carries bundle names plus the raw parsed patch layer; a
// plugin is disabled only when its entry id carries that override.
export function dshPluginDisabled(
  plugin: string,
  patchLayer: unknown[] | undefined,
): boolean {
  const id = typeof plugin === "string" ? plugin.trim() : "";
  if (!id) return false;
  return (patchLayer ?? []).some(
    (entry) =>
      entry != null &&
      typeof entry === "object" &&
      (entry as { id?: unknown }).id === id &&
      (entry as { disabled?: unknown }).disabled === true,
  );
}
