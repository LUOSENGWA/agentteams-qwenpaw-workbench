// ModelPicker — 「先 Provider，再 Model」的唯一实现（模型选择器标准）。
//
// 所有编辑模型的地方都用它，保证：
//   1. 顺序恒为 Provider → Model，模型候选按所选 Provider 过滤；
//   2. 两个框都可搜索；Provider 允许清空时表示「跟随默认」；
//   3. 只读态渲染为文本 + 「只读」徽标，而不是禁用输入框（截图标准）；
//   4. 换 Provider 时，若旧 Model 不属于新 Provider → 由调用方的
//      onChange(provider, "") 收到清空（本组件负责判定，不悄悄保留）；
//   5. Provider 候选带 group（分组判定 = lib groupModelPickerProviders）→
//      Antd 分组 options，搜索同时覆盖组名与选项名；全不带 group = 平铺。
//
// 不变量：provider 为空时模型候选 = 全量（跟随默认/自由选择场景）。
import type * as ReactNS from "react";

import { fetchModelCatalog } from "../api";
import {
  buildModelCatalogMetaLookup,
  emptyModelCatalogMetaLookup,
  lookupModelCatalogMeta,
  type ModelCatalogMetaLookup,
} from "../lib/modelCatalogMeta";
import {
  groupModelPickerProviders,
  keepModelForProvider,
  modelOptionsForProvider,
  type ModelPickerProvider,
} from "../lib/modelPickerModel";

export type { ModelPickerProvider } from "../lib/modelPickerModel";

export interface ModelPickerProps {
  providers: ModelPickerProvider[];
  provider: string;
  model: string;
  onChange: (provider: string, model: string) => void;
  /** 允许 Provider/模型留空（跟随默认）。 */
  allowEmpty?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  size?: "small" | "middle" | "large";
  /** 单行紧凑布局（表格行/设置行）：无标签、Provider 132 + 模型 240。 */
  inline?: boolean;
  providerPlaceholder?: string;
  modelPlaceholder?: string;
  /** 只读态文案（未设置时显示占位文案）。 */
  emptyText?: string;
  tr: (s: string) => string;
}

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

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

/** Model catalog metadata for the current selection; failures stay silent so
 * forms behave exactly as before when the catalog is absent (L2/old controller). */
function useModelCatalogMeta(enabled: boolean): ModelCatalogMetaLookup {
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

function catalogMetaBits(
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

export default function ModelPicker(props: ModelPickerProps): JSX.Element {
  const {
    providers,
    provider,
    model,
    onChange,
    allowEmpty = false,
    readOnly = false,
    disabled = false,
    size = "large",
    inline = false,
    providerPlaceholder,
    modelPlaceholder,
    emptyText,
    tr,
  } = props;

  // 平台模型目录元数据（可选；无目录/无权限时静默不显示）。
  const catalogLookup = useModelCatalogMeta(!!model.trim());
  const catalogMeta = lookupModelCatalogMeta(catalogLookup, provider, model);
  const metaBits = catalogMetaBits(catalogMeta, tr);

  // Provider 分组（纯逻辑 lib/groupModelPickerProviders）：无分组 = 既有
  // 平铺 options；有分组 = Antd 分组 options（组名 + 成员，成员顺序保持）。
  const providerGroups = groupModelPickerProviders(providers);
  const grouped = providerGroups.length > 1 || providerGroups[0].label !== "";
  const providerOptions = grouped
    ? providerGroups.map((g) => ({
        label: g.label,
        options: g.providers.map((p) => ({
          value: p.name,
          label: tr(p.label ?? p.name),
          disabled: p.disabled,
          // 自定义 filterOption 用：按组名搜索（Antd 默认只搜选项 label）。
          groupLabel: g.label,
        })),
      }))
    : providerGroups[0].providers.map((p) => ({
        value: p.name,
        label: tr(p.label ?? p.name),
        disabled: p.disabled,
      }));
  // Provider 搜索：选项名 + 组名都命中即保留（平铺态无 groupLabel，
  // 行为 = 原 optionFilterProp:"label"）。
  const providerFilterOption = (
    input: string,
    option?: { label?: string; groupLabel?: string },
  ): boolean => {
    const q = input.toLowerCase();
    return (
      !q ||
      String(option?.label ?? "").toLowerCase().includes(q) ||
      String(option?.groupLabel ?? "").toLowerCase().includes(q)
    );
  };
  const modelOptions = modelOptionsForProvider(providers, provider).map((m) => ({
    value: m,
    label: m,
  }));
  const searchable = { showSearch: true, optionFilterProp: "label" as const };

  if (readOnly) {
    const empty = emptyText ?? tr("未设置");
    return (
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "#8c8c8c", minWidth: 64 }}>{tr("Provider")}</span>
          <span style={{ fontSize: 14 }}>{tr(provider) || empty}</span>
          <antd.Tag style={{ marginInlineEnd: 0, fontSize: 11 }}>{tr("只读")}</antd.Tag>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12, color: "#8c8c8c", minWidth: 64 }}>{tr("模型")}</span>
          <span style={{ fontSize: 14 }}>{model || empty}</span>
        </div>
        {!inline && metaBits.length > 0 ? (
          <div style={{ fontSize: 11, color: "#8c8c8c" }}>{metaBits.join(" · ")}</div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      style={
        inline
          ? { display: "flex", gap: 6, alignItems: "center", minWidth: 0, flexWrap: "wrap" }
          : { display: "grid", gap: 8, minWidth: 0 }
      }
    >
      <antd.Select
        style={inline ? { width: 132 } : { width: "100%" }}
        size={size}
        allowClear={allowEmpty}
        disabled={disabled}
        placeholder={providerPlaceholder ?? tr("选择 Provider")}
        value={provider || undefined}
        onChange={(v: string) => {
          const next = v ?? "";
          // 换 Provider → 旧模型若不属于新 Provider 必须清空（成对不变量）。
          onChange(next, keepModelForProvider(providers, next, model));
        }}
        options={providerOptions}
        showSearch
        filterOption={providerFilterOption}
      />
      <antd.Select
        style={inline ? { width: 240 } : { width: "100%" }}
        size={size}
        allowClear={allowEmpty}
        disabled={disabled}
        placeholder={modelPlaceholder ?? tr("选择模型")}
        value={model || undefined}
        onChange={(v: string) => onChange(provider, v ?? "")}
        options={modelOptions}
        {...searchable}
      />
      {!inline && metaBits.length > 0 ? (
        <div style={{ fontSize: 11, color: "#8c8c8c" }}>{metaBits.join(" · ")}</div>
      ) : null}
    </div>
  );
}
