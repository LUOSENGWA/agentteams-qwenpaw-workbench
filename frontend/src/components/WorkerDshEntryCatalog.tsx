// WorkerDshEntryCatalog — the full DSH plugin-provided config surface.
//
// Every entry from dsh-config-surface is grouped by its providing plugin
// (entry.name), searchable and filterable. Only entries the controller marks
// writable get edit controls; schemaful-but-not-writable entries stay visible
// with an honest read-only reason and schemaless entries are counted without
// fake controls. Edits open the shared dynamic-schema editor (form / JSON).
import type * as ReactNS from "react";

import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { dshApplyLabelKey, dshEntryApply } from "../lib/dshApply.ts";
import {
  buildDshEntryCatalog,
  dshEntryDisplayName,
  dshEntryReadonlyReason,
  dshFieldDisplayName,
  type DshEntryCatalogFilter,
} from "../lib/dshEntryCatalog";
import { dshEntryHasPatch } from "../lib/dshEntryDraft";
import { dshFeatureEntryMeta } from "../lib/dshFeatureMeta";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const textOf = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export default function WorkerDshEntryCatalog({
  entries,
  patchLayer,
  inventoryHash,
  schemaSha,
  onEdit,
}: {
  entries: WorkerDshEntrySurfaceEntry[];
  patchLayer: unknown[] | undefined;
  inventoryHash?: string;
  schemaSha?: string;
  onEdit: (
    entry: WorkerDshEntrySurfaceEntry,
    mode: "form" | "json",
  ) => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<DshEntryCatalogFilter>("all");

  const catalog = React.useMemo(
    () => buildDshEntryCatalog(entries, { query, filter, patchLayer }),
    [entries, query, filter, patchLayer],
  );
  const counts = catalog.counts;

  const renderEntry = (entry: WorkerDshEntrySurfaceEntry): JSX.Element => {
    const id = textOf(entry.id);
    const meta = dshFeatureEntryMeta(id);
    const title = meta?.title ? tr(meta.title) : dshEntryDisplayName(entry) || id;
    const writable = entry.writable === true;
    const reason = dshEntryReadonlyReason(entry);
    const fields = entry.fields ?? [];
    const patched = dshEntryHasPatch(entry, patchLayer);
    return (
      <div
        key={id || JSON.stringify(entry)}
        style={{
          display: "grid",
          gap: 6,
          padding: "8px 10px",
          border: `1px solid ${t.border}`,
          borderRadius: 6,
          background: t.cardBg,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 600 }}>{title}</span>
          <span
            style={{
              fontSize: 10.5,
              fontFamily: "monospace",
              color: t.textSecondary,
            }}
          >
            {id}
          </span>
          {writable ? (
            <antd.Tag color="green" style={{ margin: 0, fontSize: 10 }}>
              {tr("可写")}
            </antd.Tag>
          ) : reason === "protected-or-untyped" ? (
            <antd.Tag color="default" style={{ margin: 0, fontSize: 10 }}>
              {tr("只读（受保护或无可用字段）")}
            </antd.Tag>
          ) : (
            <antd.Tag style={{ margin: 0, fontSize: 10 }}>
              {tr("无 schema（{s}）", {
                s: textOf(entry.status) || "unknown",
              })}
            </antd.Tag>
          )}
          {writable ? (
            <antd.Tag style={{ margin: 0, fontSize: 10 }}>
              {tr(dshApplyLabelKey(dshEntryApply(entry)))}
            </antd.Tag>
          ) : null}
          <antd.Tag
            color={patched ? "blue" : "default"}
            style={{ margin: 0, fontSize: 10 }}
          >
            {tr(patched ? "已写入 patch" : "使用默认值")}
          </antd.Tag>
          <div style={{ flex: 1 }} />
          {writable ? (
            <>
              <antd.Button
                size="small"
                type="primary"
                ghost
                onClick={() => onEdit(entry, "form")}
              >
                {tr("配置")}
              </antd.Button>
              <antd.Button
                size="small"
                type="text"
                onClick={() => onEdit(entry, "json")}
              >
                {tr("JSON")}
              </antd.Button>
            </>
          ) : null}
        </div>
        {writable && fields.length > 0 ? (
          <div
            style={{
              display: "flex",
              gap: 4,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            {fields.slice(0, 8).map((field) => (
              <span
                key={field}
                title={field}
                style={{
                  fontSize: 10.5,
                  color: t.textSecondary,
                  border: `1px solid ${t.border}`,
                  borderRadius: 4,
                  padding: "1px 5px",
                }}
              >
                {dshFieldDisplayName(field)}
              </span>
            ))}
            {fields.length > 8 ? (
              <span style={{ fontSize: 10.5, color: t.textSecondary }}>
                {tr("+{n} 个字段", { n: fields.length - 8 })}
              </span>
            ) : null}
          </div>
        ) : null}
        {!writable && reason === "protected-or-untyped" ? (
          <span style={{ fontSize: 11, color: t.textSecondary }}>
            {tr(
              "controller 未为该条目暴露可写字段（受保护的基础设施/凭据条目，或字段没有可校验的普通类型）。不提供编辑控件。",
            )}
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <antd.Collapse
      size="small"
      style={{ marginTop: 8 }}
      defaultActiveKey={["dsh-entry-catalog"]}
      items={[
        {
          key: "dsh-entry-catalog",
          label: (
            <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <span>{tr("全部插件配置（按提供插件分组）")}</span>
              <antd.Tag style={{ margin: 0, fontSize: 10 }}>
                {tr("{n} 条目", { n: counts.total })}
              </antd.Tag>
              <antd.Tag color="green" style={{ margin: 0, fontSize: 10 }}>
                {tr("{n} 可写", { n: counts.writable })}
              </antd.Tag>
            </span>
          ),
          children: (
            <div style={{ display: "grid", gap: 10, minWidth: 0 }}>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  fontSize: 11,
                  color: t.textSecondary,
                }}
              >
                <span>
                  {tr("有 schema {n}", { n: counts.schemaful })}
                </span>
                <span>
                  {tr("只读 {n}", { n: counts.readonlySchemaful })}
                </span>
                <span>{tr("无 schema {n}", { n: counts.noSchema })}</span>
                <span>{tr("已写入 patch {n}", { n: counts.patched })}</span>
              </div>
              {textOf(inventoryHash) ? (
                <div
                  style={{
                    fontSize: 11,
                    color: t.textSecondary,
                    fontFamily: "monospace",
                    wordBreak: "break-all",
                  }}
                >
                  {tr("inventory hash：{hash}", { hash: textOf(inventoryHash) })}
                  {textOf(schemaSha)
                    ? " · " + tr("schema sha256：{hash}", { hash: textOf(schemaSha) })
                    : ""}
                </div>
              ) : null}
              <span style={{ fontSize: 11, color: t.textSecondary }}>
                {tr(
                  "插件的装/卸会改变 inventory；条目按后端声明的生效方式标记。DSH bridge 每轮启动新的 dsh 进程并读取 profile patch，因此 next-turn 条目无需重启 Worker。",
                )}
              </span>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <antd.Input
                  size="small"
                  allowClear
                  style={{ flex: "1 1 180px", minWidth: 0, maxWidth: 320 }}
                  placeholder={tr("搜索插件 / 条目 / 字段 / 说明…")}
                  value={query}
                  onChange={(e: ReactNS.ChangeEvent<HTMLInputElement>) =>
                    setQuery(e.target.value)
                  }
                />
                <antd.Segmented
                  size="small"
                  value={filter}
                  options={[
                    { label: tr("全部 {n}", { n: counts.total }), value: "all" },
                    { label: tr("可写 {n}", { n: counts.writable }), value: "writable" },
                    { label: tr("只读 {n}", { n: counts.readonlySchemaful + counts.noSchema }), value: "readonly" },
                  ]}
                  onChange={(value: string | number) =>
                    setFilter(
                      value === "writable"
                        ? "writable"
                        : value === "readonly"
                          ? "readonly"
                          : "all",
                    )
                  }
                />
                <span style={{ fontSize: 11, color: t.textSecondary }}>
                  {tr("显示 {n} / {total}", {
                    n: catalog.matched,
                    total: catalog.total,
                  })}
                </span>
              </div>
              {catalog.groups.length === 0 ? (
                <span style={{ fontSize: 12, color: t.textSecondary }}>
                  {tr("没有匹配的条目")}
                </span>
              ) : (
                catalog.groups.map((group) => (
                  <div
                    key={group.plugin || "__unknown__"}
                    style={{ display: "grid", gap: 6, minWidth: 0 }}
                  >
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        alignItems: "baseline",
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600 }}>
                        {group.displayName || tr("未知插件")}
                      </span>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontFamily: "monospace",
                          color: t.textSecondary,
                        }}
                      >
                        {group.plugin || "—"}
                      </span>
                      <antd.Tag style={{ margin: 0, fontSize: 10 }}>
                        {tr("{n} 个条目", { n: group.total })}
                      </antd.Tag>
                      {group.writable > 0 ? (
                        <antd.Tag color="green" style={{ margin: 0, fontSize: 10 }}>
                          {tr("{n} 可写", { n: group.writable })}
                        </antd.Tag>
                      ) : null}
                      {group.patched > 0 ? (
                        <antd.Tag color="blue" style={{ margin: 0, fontSize: 10 }}>
                          {tr("{n} 已自定义", { n: group.patched })}
                        </antd.Tag>
                      ) : null}
                    </div>
                    <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
                      {group.entries.map(renderEntry)}
                    </div>
                  </div>
                ))
              )}
            </div>
          ),
        },
      ]}
    />
  );
}
