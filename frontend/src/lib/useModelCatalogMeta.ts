// Model catalog metadata hook shared by ModelPicker and ModelAccessEditor.
// The catalog is optional: absent permission/endpoints silently yield an empty
// lookup so existing model forms keep working unchanged.
import type * as ReactNS from "react";

import { fetchModelCatalog } from "../api";
import {
  buildModelCatalogMetaLookup,
  emptyModelCatalogMetaLookup,
  lookupModelCatalogMeta,
  type ModelCatalogMetaLookup,
} from "./modelCatalogMeta";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

const CATALOG_META_TTL_MS = 5 * 60 * 1000;
let catalogMetaCache: { at: number; lookup: ModelCatalogMetaLookup } | null = null;
let catalogMetaInflight: Promise<ModelCatalogMetaLookup> | null = null;

function loadCatalogMetaLookup(): Promise<ModelCatalogMetaLookup> {
  if (catalogMetaCache && Date.now() - catalogMetaCache.at < CATALOG_META_TTL_MS) {
    return Promise.resolve(catalogMetaCache.lookup);
  }
  if (catalogMetaInflight) return catalogMetaInflight;
  catalogMetaInflight = fetchModelCatalog()
    .then((catalog) => buildModelCatalogMetaLookup(catalog))
    .catch(() => emptyModelCatalogMetaLookup())
    .then((lookup) => {
      catalogMetaCache = { at: Date.now(), lookup };
      return lookup;
    })
    .finally(() => {
      catalogMetaInflight = null;
    });
  return catalogMetaInflight;
}

/** Catalog metadata for the current selection; failures stay silent. */
export function useModelCatalogMeta(enabled: boolean): ModelCatalogMetaLookup {
  const [lookup, setLookup] = React.useState<ModelCatalogMetaLookup>(() =>
    emptyModelCatalogMetaLookup(),
  );
  React.useEffect(() => {
    if (!enabled) return;
    let live = true;
    void loadCatalogMetaLookup().then((value) => {
      if (live) setLookup(value);
    });
    return () => {
      live = false;
    };
  }, [enabled]);
  return lookup;
}

const fmtCatalogNumber = (value?: number | null): string =>
  typeof value === "number" && Number.isFinite(value) ? value.toLocaleString() : "";

export function catalogMetaBits(
  meta: ReturnType<typeof lookupModelCatalogMeta>,
  tr: (s: string) => string,
): string[] {
  if (!meta) return [];
  const bits: string[] = [];
  const ctx = fmtCatalogNumber(meta.contextWindow);
  if (ctx) bits.push(`${tr("上下文")}: ${ctx}`);
  if (meta.toolCalling != null) bits.push(`${tr("工具调用")}: ${meta.toolCalling ? "✓" : "—"}`);
  if (meta.reasoningSupported != null) bits.push(`${tr("推理")}: ${meta.reasoningSupported ? "✓" : "—"}`);
  if (meta.input?.length) bits.push(`${tr("输入")}: ${meta.input.join("/")}`);
  return bits;
}
