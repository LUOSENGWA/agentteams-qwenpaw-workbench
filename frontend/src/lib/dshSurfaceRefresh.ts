// DSH config-surface refresh contract — pure helpers shared by the API layer
// and the plugin panel.
//
// The controller's dsh-config-surface is derived from the worker's plugin
// inventory (`dsh --profile headless --dump-config-schema`). Installing or
// removing a plugin changes both the inventory hash and the schema, so every
// plugin operation must invalidate all three cached reads together:
//   - worker-dsh-plugins        (profile dependency/bundle inventory)
//   - worker-dsh-schema         (raw dump JSON Schema + sha256)
//   - worker-dsh-entry-surface  (dynamic entries + inventory hash)
// Entry/plugin-config writes only change the profile patch layer, so they
// invalidate the patch-bearing reads (plugins + entry surface) but not the
// schema itself.

export const DSH_PLUGIN_OPERATION_TAGS = [
  "worker-dsh-plugins",
  "worker-dsh-schema",
  "worker-dsh-entry-surface",
] as const;

export const DSH_ENTRY_WRITE_TAGS = [
  "worker-dsh-plugins",
  "worker-dsh-entry-surface",
] as const;

/** The surface identity changed when the inventory hash (or schema sha256)
 * moves. Empty/undefined values never count as a change. */
export function dshSurfaceIdentityChanged(
  previous: { inventoryHash?: string; schemaSha?: string } | null | undefined,
  next: { inventoryHash?: string; schemaSha?: string } | null | undefined,
): boolean {
  if (!previous || !next) return false;
  const prevHash = (previous.inventoryHash ?? "").trim();
  const nextHash = (next.inventoryHash ?? "").trim();
  if (prevHash && nextHash && prevHash !== nextHash) return true;
  const prevSha = (previous.schemaSha ?? "").trim();
  const nextSha = (next.schemaSha ?? "").trim();
  return Boolean(prevSha && nextSha && prevSha !== nextSha);
}

export function dshInventoryHashChanged(
  previous: string | undefined,
  next: string | undefined,
): boolean {
  const prev = (previous ?? "").trim();
  const value = (next ?? "").trim();
  return Boolean(prev && value && prev !== value);
}
