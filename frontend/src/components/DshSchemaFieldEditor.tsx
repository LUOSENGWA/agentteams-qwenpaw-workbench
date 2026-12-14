// DshSchemaFieldEditor — the single field renderer for DSH entry fields and
// plugin configSchema forms. Control choice comes only from field metadata
// (select for enum/const, switch for boolean, number input with bounds for
// integer/number, a mode selector for simple unions, JSON editor with nested
// hints for object/array, text input for plain strings). Legacy surfaces
// without field_meta fall back to the type-driven controls.
import type * as ReactNS from "react";

import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { dshApplyLabelKey, type DshApply } from "../lib/dshApply.ts";
import {
  dshFieldBoundsLabel,
  dshFieldControl,
  dshFieldErrorMessage,
  dshFieldNestedHints,
  dshFieldTypeSummary,
  dshJsonText,
  dshUnionDefaultMode,
  dshUnionModeIndex,
  dshUnionModeInitialValue,
  dshValueLabel,
  validateDshFieldValue,
  type DshFieldControl,
  type DshFieldMeta,
  type DshUnionMode,
} from "../lib/dshFieldSchema.ts";

const host = window.QwenPaw.host;
const React: typeof ReactNS = host.React;
const antd = host.antd;

export interface DshSchemaFieldEditorProps {
  name: string;
  meta: DshFieldMeta;
  label?: string;
  help?: string;
  value?: unknown;
  onChange?: (value: unknown) => void;
  /** Controlled JSON text (entry drafts preserve invalid text across edits). */
  jsonText?: string;
  onJsonTextChange?: (text: string) => void;
  error?: string;
  apply?: DshApply;
  disabled?: boolean;
}

function parseJsonText(text: string): { ok: true; value: unknown } | { ok: false } {
  if (text.trim() === "") return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

export default function DshSchemaFieldEditor({
  name,
  meta,
  label,
  help,
  value,
  onChange,
  jsonText,
  onJsonTextChange,
  error,
  apply,
  disabled,
}: DshSchemaFieldEditorProps): JSX.Element {
  const tr = useT();
  const t = useThemeColors();
  const control = React.useMemo(() => dshFieldControl(meta), [meta]);
  const isJson = control.kind === "json";
  const controlledJson = jsonText !== undefined;
  const [localText, setLocalText] = React.useState(() => dshJsonText(value));
  const text = controlledJson ? jsonText ?? "" : localText;

  const parsedJson = isJson ? parseJsonText(text) : null;
  const jsonParseError =
    isJson && parsedJson && !parsedJson.ok ? tr("JSON 格式不对") : "";

  React.useEffect(() => {
    if (controlledJson) return;
    setLocalText((prev) => {
      const parsed = parseJsonText(prev);
      if (
        parsed.ok &&
        JSON.stringify(parsed.value) === JSON.stringify(value)
      ) {
        return prev;
      }
      return dshJsonText(value);
    });
  }, [value, controlledJson]);

  const emit = React.useCallback(
    (next: unknown) => {
      onChange?.(next);
    },
    [onChange],
  );

  const unionControl = control.kind === "union" ? control : null;
  const derivedUnionMode = unionControl
    ? dshUnionModeIndex(unionControl.modes, value)
    : -1;
  const [selectedUnionMode, setSelectedUnionMode] = React.useState(() =>
    unionControl
      ? dshUnionDefaultMode(unionControl.modes, meta.type)
      : 0,
  );
  React.useEffect(() => {
    if (derivedUnionMode >= 0) setSelectedUnionMode(derivedUnionMode);
  }, [derivedUnionMode]);
  const activeUnionMode = unionControl
    ? derivedUnionMode >= 0
      ? derivedUnionMode
      : selectedUnionMode
    : -1;
  const activeUnionBranch: DshUnionMode | null =
    unionControl && activeUnionMode >= 0
      ? unionControl.modes[activeUnionMode] ?? null
      : null;

  const isNull = isJson
    ? text.trim() === "null"
    : value === null;
  const setNull = (): void => {
    if (isJson) {
      if (controlledJson) onJsonTextChange?.("null");
      else {
        setLocalText("null");
        emit(null);
      }
      return;
    }
    emit(null);
  };
  const clearNull = (): void => {
    if (isJson) {
      if (controlledJson) onJsonTextChange?.("");
      else {
        setLocalText("");
        emit(undefined);
      }
      return;
    }
    emit(undefined);
  };

  let localError = "";
  if (isJson) {
    if (parsedJson?.ok && parsedJson.value !== undefined) {
      const result = validateDshFieldValue(parsedJson.value, meta, name);
      if (!result.ok) localError = dshFieldErrorMessage(result);
    }
  } else if (value !== undefined) {
    const result = validateDshFieldValue(value, meta, name);
    if (!result.ok) localError = dshFieldErrorMessage(result);
  }
  const shownError = error || jsonParseError || localError;
  const hasError = shownError !== "";

  const renderControl = (
    fieldMeta: DshFieldMeta,
    fieldValue: unknown,
    onValue: (next: unknown) => void,
  ): ReactNS.ReactNode => {
    const fieldControl: DshFieldControl = dshFieldControl(fieldMeta);
    const status = hasError ? "error" : undefined;
    switch (fieldControl.kind) {
      case "select":
        return (
          <antd.Select
            size="small"
            style={{ minWidth: 220, maxWidth: 520 }}
            allowClear
            disabled={disabled}
            status={status}
            value={
              fieldValue === null || fieldValue === undefined
                ? undefined
                : fieldValue
            }
            onChange={(v: unknown) => onValue(v === null ? undefined : v)}
            options={fieldControl.options}
          />
        );
      case "boolean":
        return (
          <antd.Switch
            size="small"
            disabled={disabled}
            checked={fieldValue === true}
            onChange={(v: boolean) => onValue(v)}
          />
        );
      case "number":
        return (
          <antd.InputNumber
            size="small"
            style={{ width: 220 }}
            disabled={disabled}
            status={status}
            value={typeof fieldValue === "number" ? fieldValue : null}
            min={
              fieldControl.exclusiveMinimum !== undefined
                ? fieldControl.exclusiveMinimum
                : fieldControl.minimum
            }
            max={
              fieldControl.exclusiveMaximum !== undefined
                ? fieldControl.exclusiveMaximum
                : fieldControl.maximum
            }
            step={fieldControl.integer ? 1 : 0.01}
            precision={fieldControl.integer ? 0 : undefined}
            onChange={(v: number | null) =>
              onValue(v === null || v === undefined ? undefined : v)
            }
          />
        );
      case "string":
        return (
          <antd.Input
            size="small"
            style={{ maxWidth: 520 }}
            disabled={disabled}
            status={status}
            value={typeof fieldValue === "string" ? fieldValue : ""}
            onChange={(e: { target: { value: string } }) => onValue(e.target.value)}
          />
        );
      case "union": {
        const modes = fieldControl.modes;
        const index = dshUnionModeIndex(modes, fieldValue);
        const active = index >= 0 ? index : activeUnionMode;
        const mode = modes[active] ?? modes[0];
        return (
          <div style={{ display: "grid", gap: 4, justifyItems: "start" }}>
            <antd.Select
              size="small"
              style={{ width: 260 }}
              disabled={disabled}
              status={status}
              value={active}
              options={modes.map((m, i) => ({ value: i, label: m.label }))}
              onChange={(v: number | string) => {
                const nextIndex = Number(v);
                setSelectedUnionMode(nextIndex);
                const nextMode = modes[nextIndex];
                if (nextMode) onValue(dshUnionModeInitialValue(nextMode, fieldValue));
              }}
            />
            {mode && mode.kind !== "literal"
              ? renderControl(mode.meta, fieldValue, onValue)
              : null}
          </div>
        );
      }
      case "json":
        return null;
    }
  };

  const bounds = dshFieldBoundsLabel(meta);
  const nestedHints = isJson ? dshFieldNestedHints(meta) : [];
  const labelText = label || meta.title || name;

  return (
    <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 6,
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600 }}>{labelText}</span>
        <span
          style={{
            fontSize: 10.5,
            fontFamily: "monospace",
            color: t.textSecondary,
          }}
        >
          {name}
        </span>
        {meta.required ? (
          <>
            <span style={{ color: t.fail }}>*</span>
            <antd.Tag color="red" style={{ margin: 0, fontSize: 10 }}>
              {tr("必填")}
            </antd.Tag>
          </>
        ) : null}
        {meta.type || meta.union || meta.enum || meta.const !== undefined ? (
          <span style={{ fontSize: 10, color: t.textSecondary }}>
            {dshFieldTypeSummary(meta)}
          </span>
        ) : null}
        {apply ? (
          <antd.Tag
            color={apply === "restart" ? "red" : undefined}
            style={{ margin: 0, fontSize: 10 }}
          >
            {tr(dshApplyLabelKey(apply))}
          </antd.Tag>
        ) : null}
        {isNull ? (
          <antd.Tag style={{ margin: 0, fontSize: 10 }}>
            {tr("null（使用默认值）")}
          </antd.Tag>
        ) : null}
      </div>
      {help ? (
        <span style={{ fontSize: 11, color: t.textSecondary }}>{help}</span>
      ) : null}
      {meta.description && meta.description !== help ? (
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {meta.description}
        </span>
      ) : null}
      {meta.pattern ? (
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("匹配模式：{p}", { p: meta.pattern })}
        </span>
      ) : null}
      {bounds ? (
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("取值范围：{b}", { b: bounds })}
        </span>
      ) : null}
      {meta.default !== undefined ? (
        <span style={{ fontSize: 11, color: t.textSecondary }}>
          {tr("默认值：{v}", { v: dshValueLabel(meta.default) })}
        </span>
      ) : null}
      {control.nullable ? (
        isNull ? (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <antd.Button
              size="small"
              type="link"
              disabled={disabled}
              onClick={clearNull}
            >
              {tr("取消 null")}
            </antd.Button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <antd.Button
              size="small"
              type="link"
              disabled={disabled}
              onClick={setNull}
            >
              {tr("设为 null（使用默认值）")}
            </antd.Button>
          </div>
        )
      ) : null}
      {isJson ? (
        <>
          <antd.Input.TextArea
            rows={4}
            disabled={disabled}
            status={hasError ? "error" : undefined}
            value={text}
            onChange={(e: { target: { value: string } }) => {
              const next = e.target.value;
              if (controlledJson) {
                onJsonTextChange?.(next);
                return;
              }
              setLocalText(next);
              const parsed = parseJsonText(next);
              if (parsed.ok) emit(parsed.value);
            }}
            style={{ fontFamily: "monospace", fontSize: 12 }}
          />
          {nestedHints.length > 0 ? (
            <div
              style={{
                border: `1px solid ${t.border}`,
                borderRadius: 4,
                padding: "4px 6px",
                background: t.cardBg,
              }}
            >
              <span style={{ fontSize: 10.5, color: t.textSecondary }}>
                {tr("嵌套结构")}
              </span>
              <pre
                style={{
                  margin: 0,
                  fontSize: 10.5,
                  color: t.textSecondary,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontFamily: "monospace",
                }}
              >
                {nestedHints.join("\n")}
              </pre>
            </div>
          ) : null}
        </>
      ) : (
        <div style={{ display: "grid", gap: 4, justifyItems: "start" }}>
          {control.kind === "union" && unionControl && activeUnionBranch ? (
            <span style={{ fontSize: 10, color: t.textSecondary }}>
              {tr("取值形式")}
            </span>
          ) : null}
          {renderControl(meta, value, emit)}
        </div>
      )}
      {shownError ? (
        <span style={{ fontSize: 11, color: t.fail }}>{shownError}</span>
      ) : null}
    </div>
  );
}
