// DSH entry field controls — driven by the surface field types
// (boolean → Switch, integer/number → InputNumber, string → Input, everything
// else → JSON textarea). Labels/help come from the i18n-backed
// dshFeatureMeta map; fields without an entry in that map keep their technical
// names.
import type * as ReactNS from "react";

import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { dshFeatureFieldMeta } from "../lib/dshFeatureMeta";
import {
  dshFieldType,
  type DshEntryDraft,
} from "../lib/dshEntryDraft";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export default function DshEntryFieldEditor({
  entry,
  fields,
  draft,
  onChange,
}: {
  entry: WorkerDshEntrySurfaceEntry;
  fields: string[];
  draft: DshEntryDraft;
  onChange: (next: DshEntryDraft) => void;
}) {
  const tr = useT();
  const t = useThemeColors();
  const entryId = typeof entry.id === "string" ? entry.id : "";

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {fields.map((field) => {
        const type = dshFieldType(entry, field);
        const meta = dshFeatureFieldMeta(entryId, field);
        const label = meta?.label ? tr(meta.label) : field;
        const help = meta?.help ? tr(meta.help) : "";
        const setValue = (value: unknown) =>
          onChange({ ...draft, values: { ...draft.values, [field]: value } });
        const setJson = (value: string) =>
          onChange({ ...draft, json: { ...draft.json, [field]: value } });
        return (
          <div key={field} style={{ display: "grid", gap: 4, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 6,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
              <span
                style={{
                  fontSize: 10.5,
                  fontFamily: "monospace",
                  color: t.textSecondary,
                }}
              >
                {field}
              </span>
              {type ? (
                <span style={{ fontSize: 10, color: t.textSecondary }}>
                  {type}
                </span>
              ) : null}
            </div>
            {help ? (
              <span style={{ fontSize: 11, color: t.textSecondary }}>
                {help}
              </span>
            ) : null}
            {type === "boolean" ? (
              <antd.Switch
                size="small"
                checked={draft.values[field] === true}
                onChange={(v: boolean) => setValue(v)}
              />
            ) : type === "integer" || type === "number" ? (
              <antd.InputNumber
                size="small"
                style={{ width: 220 }}
                value={
                  typeof draft.values[field] === "number"
                    ? (draft.values[field] as number)
                    : undefined
                }
                onChange={(v: number | null) => setValue(v === null ? undefined : v)}
              />
            ) : type === "string" ? (
              <antd.Input
                size="small"
                style={{ maxWidth: 520 }}
                value={
                  typeof draft.values[field] === "string"
                    ? (draft.values[field] as string)
                    : ""
                }
                onChange={(e: { target: { value: string } }) =>
                  setValue(e.target.value)
                }
              />
            ) : (
              <antd.Input.TextArea
                rows={3}
                value={draft.json[field] ?? ""}
                onChange={(e: { target: { value: string } }) =>
                  setJson(e.target.value)
                }
                style={{ fontFamily: "monospace", fontSize: 12 }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
