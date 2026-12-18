// Plugin manifest configSchema form — the same field renderer as DSH entry
// fields. No second enum/boolean/number implementation lives here.
import type * as ReactNS from "react";

import {
  dshPluginConfigFields,
  type DshFieldMeta,
} from "../lib/dshFieldSchema.ts";
import DshSchemaFieldEditor from "./DshSchemaFieldEditor";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;

/** schema -> exposed top-level fields; null when the schema has no properties
 * (caller falls back to the raw JSON editor). */
export function dshSchemaFields(
  schema: unknown,
): [string, DshFieldMeta][] | null {
  const fields = dshPluginConfigFields(schema);
  if (!fields) return null;
  return fields.map((field) => [field.name, field.meta]);
}

/** 由插件 configSchema 动态渲染设置表单（插件即 surface）。 */
export default function DshPluginConfigForm({
  schema,
  value,
  onChange,
}: {
  schema: unknown;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  /** Kept for callers; the unified editor uses theme colors itself. */
  textSecondary?: string;
}) {
  const fields = dshSchemaFields(schema);
  if (!fields) return null;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {fields.map(([key, meta]) => (
        <DshSchemaFieldEditor
          key={key}
          name={key}
          meta={meta}
          label={meta.title || key}
          value={value[key]}
          onChange={(next) => {
            const out = { ...value };
            if (next === undefined) delete out[key];
            else out[key] = next;
            onChange(out);
          }}
        />
      ))}
    </div>
  );
}
