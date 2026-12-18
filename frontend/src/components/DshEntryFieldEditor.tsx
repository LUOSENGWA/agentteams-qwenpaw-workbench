// DSH entry field controls — a thin adapter over DshSchemaFieldEditor.
// Field metadata comes from the controller's dsh-config-surface `field_meta`
// (legacy surfaces without it fall back to `types`/`defaults`/`required`).
// Labels/help come from the i18n-backed dshFeatureMeta map; fields without an
// entry in that map keep their technical names.
import type * as ReactNS from "react";

import type { WorkerDshEntrySurfaceEntry } from "../api/domains/worker";
import { useT } from "../i18n";
import { dshFeatureFieldMeta } from "../lib/dshFeatureMeta";
import { dshFieldDisplayName } from "../lib/dshEntryCatalog";
import { dshEntryApply } from "../lib/dshApply.ts";
import { dshEntryFieldMeta } from "../lib/dshFieldSchema.ts";
import {
  type DshEntryDraft,
} from "../lib/dshEntryDraft";
import DshSchemaFieldEditor from "./DshSchemaFieldEditor";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

export default function DshEntryFieldEditor({
  entry,
  fields,
  draft,
  onChange,
  errors,
}: {
  entry: WorkerDshEntrySurfaceEntry;
  fields: string[];
  draft: DshEntryDraft;
  onChange: (next: DshEntryDraft) => void;
  errors?: Record<string, string>;
}) {
  const tr = useT();
  const entryId = typeof entry.id === "string" ? entry.id : "";
  const apply = dshEntryApply(entry);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {fields.map((field) => {
        const meta = dshEntryFieldMeta(entry, field);
        const feature = dshFeatureFieldMeta(entryId, field);
        const label = feature?.label
          ? tr(feature.label)
          : meta.title || dshFieldDisplayName(field);
        const help = feature?.help ? tr(feature.help) : "";
        return (
          <React.Fragment key={field}>
            <DshSchemaFieldEditor
              name={field}
              meta={meta}
              label={label}
              help={help || undefined}
              value={draft.values[field]}
              onChange={(value) =>
                onChange({
                  ...draft,
                  values: { ...draft.values, [field]: value },
                })
              }
              jsonText={draft.json[field] ?? ""}
              onJsonTextChange={(value) =>
                onChange({
                  ...draft,
                  json: { ...draft.json, [field]: value },
                })
              }
              error={errors?.[field]}
              apply={apply}
            />
          </React.Fragment>
        );
      })}
    </div>
  );
}
