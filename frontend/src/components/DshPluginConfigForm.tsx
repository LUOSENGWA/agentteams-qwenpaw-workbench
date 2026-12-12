import type * as ReactNS from "react";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

/** JSON-Schema 子集（插件 manifest 的 dsh.configSchema）：object/boolean/
 *  string/number/integer/enum。插件新增字段无需改面板代码（surface 跟随）。 */
export interface DshSchemaNode {
  type?: string;
  title?: string;
  description?: string;
  enum?: unknown[];
  default?: unknown;
  properties?: Record<string, DshSchemaNode>;
}

/** schema -> 字段列表；无 properties 时返回 null（调用方回退 JSON 编辑）。 */
export function dshSchemaFields(
  schema: unknown,
): [string, DshSchemaNode][] | null {
  if (!schema || typeof schema !== "object") return null;
  const node = schema as DshSchemaNode;
  const props = node.properties;
  if (!props || typeof props !== "object") return null;
  return Object.entries(props);
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: DshSchemaNode;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (Array.isArray(field.enum) && field.enum.length > 0) {
    return (
      <antd.Select
        size="small"
        style={{ width: 220 }}
        allowClear
        value={value as string | undefined}
        onChange={(v: string | undefined) => onChange(v)}
        options={field.enum.map((e) => ({ value: e as string, label: String(e) }))}
      />
    );
  }
  if (field.type === "boolean") {
    return (
      <antd.Switch
        checked={value === true}
        onChange={(v: boolean) => onChange(v)}
      />
    );
  }
  if (field.type === "number" || field.type === "integer") {
    return (
      <antd.InputNumber
        size="small"
        value={typeof value === "number" ? value : undefined}
        onChange={(v: number | null) => onChange(v === null ? undefined : v)}
      />
    );
  }
  return (
    <antd.Input
      size="small"
      style={{ width: 320 }}
      value={typeof value === "string" ? value : ""}
      onChange={(e: { target: { value: string } }) => onChange(e.target.value)}
    />
  );
}

/** 由插件 configSchema 动态渲染设置表单（插件即 surface）。 */
export default function DshPluginConfigForm({
  schema,
  value,
  onChange,
  textSecondary,
}: {
  schema: unknown;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  textSecondary: string;
}) {
  const fields = dshSchemaFields(schema);
  if (!fields) return null;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {fields.map(([key, field]) => (
        <div key={key} style={{ display: "grid", gap: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ flex: 1, fontSize: 12 }}>
              {field.title || key}
            </span>
            <FieldInput
              field={field}
              value={value[key]}
              onChange={(v) => onChange({ ...value, [key]: v })}
            />
          </div>
          {field.description ? (
            <span style={{ fontSize: 11, color: textSecondary }}>
              {field.description}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
