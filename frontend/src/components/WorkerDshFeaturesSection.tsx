// WorkerDshFeaturesSection — structured DSH runtime settings (Plugins /
// features). Data comes from the controller dsh-config-surface; only non-model
// native entries are grouped here. Model/provider selection stays with the
// shared Worker model picker; "Native entries (all)" remains the fallback for
// every writable entry and for raw JSON editing.
import type * as ReactNS from "react";

import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import {
  DSH_FEATURE_GROUPS,
  type DshFeatureEntryMeta,
  type DshFeatureGroupMeta,
} from "../lib/dshFeatureMeta";
import {
  buildDshEntryConfig,
  buildDshEntryDraft,
  dshEntryCurrentConfig,
  dshEntryHasPatch,
  sameDshEntryValue,
  type DshEntryDraft,
} from "../lib/dshEntryDraft";
import { dshApplyLabelKey, dshEntryApply } from "../lib/dshApply.ts";
import { dshEntryValidationErrors } from "../lib/dshFieldSchema.ts";
import DshEntryFieldEditor from "./DshEntryFieldEditor";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

const textOf = (v: unknown): string =>
  typeof v === "string" ? v.trim() : "";

export interface DshEntrySaveResult {
  ok: boolean;
  error?: string;
}

interface FeatureCardModel {
  meta: DshFeatureEntryMeta;
  entry: WorkerDshEntrySurfaceEntry;
  current: Record<string, unknown>;
  patched: boolean;
}

function FeatureEntryCard({
  meta,
  entry,
  current,
  patched,
  onSave,
  onAdvanced,
}: {
  meta: DshFeatureEntryMeta;
  entry: WorkerDshEntrySurfaceEntry;
  current: Record<string, unknown>;
  patched: boolean;
  onSave: (
    entry: WorkerDshEntrySurfaceEntry,
    config: Record<string, unknown>,
  ) => Promise<DshEntrySaveResult>;
  onAdvanced: (entry: WorkerDshEntrySurfaceEntry) => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const entryId = textOf(entry.id);
  const allFields = entry.fields ?? [];
  const primary = meta.primary?.length
    ? meta.primary.filter((f) => allFields.includes(f))
    : allFields;
  const advanced = allFields.filter((f) => !primary.includes(f));
  const currentKey = JSON.stringify(current);
  const initial = React.useMemo(
    () => buildDshEntryDraft(entry, current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entry, currentKey],
  );
  const [draft, setDraft] = React.useState<DshEntryDraft>(() =>
    buildDshEntryDraft(entry, current),
  );
  const [saving, setSaving] = React.useState(false);
  const [err, setErr] = React.useState("");
  React.useEffect(() => {
    setDraft(buildDshEntryDraft(entry, current));
    setErr("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, currentKey]);

  const built = buildDshEntryConfig(entry, draft, initial, current);
  const dirty = !built.ok || !sameDshEntryValue(built.config, current);
  const validation = built.ok ? dshEntryValidationErrors(entry, built.config) : [];
  const fieldErrors: Record<string, string> = {};
  for (const item of validation) {
    if (!(item.field in fieldErrors)) fieldErrors[item.field] = item.message;
  }

  const save = async (): Promise<void> => {
    if (!built.ok || !dirty || saving) return;
    setSaving(true);
    setErr("");
    try {
      const result = await onSave(entry, built.config);
      if (!result.ok) setErr(result.error || tr("保存失败"));
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr("保存失败"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        display: "grid",
        gap: 8,
        padding: 10,
        border: `1px solid ${t.border}`,
        borderRadius: 8,
        background: t.cardBg,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600 }}>{tr(meta.title)}</span>
        <span
          style={{
            fontSize: 10.5,
            fontFamily: "monospace",
            color: t.textSecondary,
          }}
        >
          {entryId}
        </span>
        <antd.Tag style={{ margin: 0, fontSize: 10 }}>
          {tr(dshApplyLabelKey(dshEntryApply(entry)))}
        </antd.Tag>
        <antd.Tag
          color={patched ? "blue" : "default"}
          style={{ margin: 0, fontSize: 10 }}
        >
          {tr(patched ? "已写入 patch" : "使用默认值")}
        </antd.Tag>
        {dirty ? (
          <antd.Tag color="orange" style={{ margin: 0, fontSize: 10 }}>
            {tr("未保存")}
          </antd.Tag>
        ) : null}
        <div style={{ flex: 1 }} />
        <antd.Button
          size="small"
          loading={saving}
          disabled={saving || !built.ok || !dirty || validation.length > 0}
          onClick={() => void save()}
        >
          {tr("保存")}
        </antd.Button>
        <antd.Button
          size="small"
          type="text"
          disabled={saving || !dirty}
          onClick={() => {
            setDraft(initial);
            setErr("");
          }}
        >
          {tr("重置")}
        </antd.Button>
      </div>
      <span style={{ fontSize: 11, color: t.textSecondary }}>
        {tr(meta.help)}
      </span>
      {primary.length > 0 ? (
        <DshEntryFieldEditor
          entry={entry}
          fields={primary}
          draft={draft}
          errors={fieldErrors}
          onChange={setDraft}
        />
      ) : (
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("该配置项没有可由 schema 驱动的字段，请使用高级 JSON 编辑。")}
        </span>
      )}
      {advanced.length > 0 ? (
        <antd.Collapse
          size="small"
          items={[
            {
              key: "advanced",
              label: tr("高级字段（{n}）", { n: advanced.length }),
              children: (
                <DshEntryFieldEditor
                  entry={entry}
                  fields={advanced}
                  draft={draft}
                  errors={fieldErrors}
                  onChange={setDraft}
                />
              ),
            },
          ]}
        />
      ) : null}
      {!built.ok ? (
        <span style={{ fontSize: 11, color: "#faad14" }}>
          {tr("字段值必须是合法 JSON")} · {built.field}
        </span>
      ) : validation.length > 0 ? (
        <span style={{ fontSize: 11, color: t.fail }}>
          {validation[0].message}
        </span>
      ) : null}
      {err ? (
        <antd.Alert type="warning" showIcon message={err} />
      ) : null}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1 }} />
        <antd.Button
          size="small"
          type="text"
          disabled={saving}
          onClick={() => onAdvanced(entry)}
        >
          {tr("高级 JSON 编辑")}
        </antd.Button>
      </div>
    </div>
  );
}

export default function WorkerDshFeaturesSection({
  entries,
  patchLayer,
  onSave,
  onAdvanced,
}: {
  entries: WorkerDshEntrySurfaceEntry[];
  patchLayer: unknown[] | undefined;
  onSave: (
    entry: WorkerDshEntrySurfaceEntry,
    config: Record<string, unknown>,
  ) => Promise<DshEntrySaveResult>;
  onAdvanced: (entry: WorkerDshEntrySurfaceEntry) => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const groups = React.useMemo(() => {
    const byId = new Map<string, WorkerDshEntrySurfaceEntry>();
    for (const entry of entries) {
      const id = textOf(entry.id);
      if (id) byId.set(id, entry);
    }
    const out: {
      group: DshFeatureGroupMeta;
      cards: FeatureCardModel[];
    }[] = [];
    for (const group of DSH_FEATURE_GROUPS) {
      const cards: FeatureCardModel[] = [];
      for (const meta of group.entries) {
        const entry = byId.get(meta.id);
        if (!entry || entry.writable !== true) continue;
        cards.push({
          meta,
          entry,
          current: dshEntryCurrentConfig(entry, patchLayer),
          patched: dshEntryHasPatch(entry, patchLayer),
        });
      }
      if (cards.length > 0) out.push({ group, cards });
    }
    return out;
  }, [entries, patchLayer]);

  if (groups.length === 0) return null;

  return (
    <antd.Collapse
      size="small"
      style={{ marginTop: 8 }}
      defaultActiveKey={["dsh-features"]}
      items={[
        {
          key: "dsh-features",
          label: tr("插件与功能"),
          children: (
            <div style={{ display: "grid", gap: 12 }}>
              <span style={{ fontSize: 11, color: t.textSecondary }}>
                {tr(
                  "模型/Provider 默认由 Worker「模型配置」选择；DSH 原生高级模型项见「DSH 原生模型（高级）」，其余可写/只读条目见下方「全部插件配置」。API key 由网关/环境注入。",
                )}
              </span>
              {groups.map(({ group, cards }) => (
                <div
                  key={group.title}
                  style={{ display: "grid", gap: 8, minWidth: 0 }}
                >
                  <div style={{ display: "grid", gap: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>
                      {tr(group.title)}
                    </span>
                    <span style={{ fontSize: 11, color: t.textSecondary }}>
                      {tr(group.help)}
                    </span>
                  </div>
                  {cards.map(({ meta, entry, current, patched }) => (
                    <FeatureEntryCard
                      key={textOf(entry.id)}
                      meta={meta}
                      entry={entry}
                      current={current}
                      patched={patched}
                      onSave={onSave}
                      onAdvanced={onAdvanced}
                    />
                  ))}
                </div>
              ))}
            </div>
          ),
        },
      ]}
    />
  );
}
