// 模板版本面板（T-59，9.588 起）：项目工作流面板头部「模板版本」开关 +
// 展开后的版本列表 / 与当前绑定版本的差异摘要 / 恢复为草稿。
// 只对模板绑定项目渲染（调用方按 templateId 决定是否挂载）；数据全部来自 API，
// 无版本时诚实空态，不造数据。

import {
  fetchTemplateVersions,
  fetchTemplateDiff,
  restoreTemplateDraft,
  type TemplateVersionMeta,
  type TemplateDiff,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

export interface TemplateVersionsToggleProps {
  open: boolean;
  onToggle: () => void;
}

export function TemplateVersionsToggle(props: TemplateVersionsToggleProps) {
  const tr = useT();
  return (
    <button
      type="button"
      aria-expanded={props.open}
      onClick={props.onToggle}
      style={{
        cursor: "pointer",
        textDecoration: "underline",
        flexShrink: 0,
        background: "none",
        border: "none",
        padding: 0,
        font: "inherit",
        color: "inherit",
      }}
    >
      {props.open ? tr("收起模板版本") : tr("模板版本")}
    </button>
  );
}

export interface TemplateVersionsPanelProps {
  /** 模板 id（空串 = 未绑定模板，不渲染）。 */
  templateId: string;
  /** 实例当前绑定的版本（0 = 未绑定版本）。 */
  boundVersion: number;
}

export function TemplateVersionsPanel(props: TemplateVersionsPanelProps) {
  const { templateId, boundVersion } = props;
  const t = useThemeColors();
  const tr = useT();
  const [list, setList] = React.useState<TemplateVersionMeta[] | null>(null);
  const [loadError, setLoadError] = React.useState(false);
  const [diff, setDiff] = React.useState<{ v: number; diff: TemplateDiff } | null>(null);
  const [diffError, setDiffError] = React.useState(false);
  const [diffRequested, setDiffRequested] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [restoring, setRestoring] = React.useState(false);
  const [restoreFailed, setRestoreFailed] = React.useState(false);
  const [note, setNote] = React.useState("");

  const [loading, setLoading] = React.useState(false);
  // Track the bound version at fetch time: a late resolve for a previous
  // binding must not resurrect a stale diff.
  const boundVersionRef = React.useRef(boundVersion);
  React.useEffect(() => {
    boundVersionRef.current = boundVersion;
  }, [boundVersion]);
  const templateIdRef = React.useRef(templateId);
  React.useEffect(() => {
    templateIdRef.current = templateId;
  }, [templateId]);
  const loadVersions = React.useCallback(() => {
    if (!templateId) return;
    setLoading(true);
    setLoadError(false);
    setList(null);
    let dead = false;
    void fetchTemplateVersions(templateId)
      .then((items) => {
        if (!dead) setList(items);
      })
      .catch(() => {
        if (!dead) setLoadError(true);
      })
      .finally(() => {
        setLoading(false);
      });
    return () => {
      dead = true;
    };
  }, [templateId]);

  React.useEffect(loadVersions, [loadVersions]);

  // 绑定版本变化后，旧差异不再可信。
  React.useEffect(() => {
    setDiff(null);
    setDiffError(false);
    setRestoreFailed(false);
    setNote("");
  }, [boundVersion]);

  const inspectVersion = React.useCallback(
    (v: number) => {
      // antd.Tag has no `disabled` prop; guard duplicate diff fetches here.
      if (busy || restoring) return;
      if (!templateId || !boundVersion || v === boundVersion) {
        setDiff(null);
        setDiffError(false);
        setRestoreFailed(false);
        setNote("");
        return;
      }
      setBusy(true);
      setDiff(null);
      setDiffError(false);
      setDiffRequested(v);
      void fetchTemplateDiff(templateId, v, boundVersion)
        .then((d) => {
          if (boundVersionRef.current === boundVersion) setDiff({ v, diff: d });
        })
        .catch(() => setDiffError(true))
        .finally(() => setBusy(false));
    },
    [templateId, boundVersion, busy, restoring],
  );

  const restoreDraft = React.useCallback(
    (v: number) => {
      if (restoring) return;
      setRestoring(true);
      setRestoreFailed(false);
      setDiffError(false);
      setNote("");
      void restoreTemplateDraft(templateId, v)
        .then((res) => {
          // Restoring the already-bound version is a no-op (changed=false):
          // do not claim a new draft was generated. The inspected diff is
          // stale once a restore ran; clear it so it cannot be restored twice.
          setDiff(null);
          setNote(res.changed ? tr("已生成草稿 v{n}", { n: res.version }) : tr("已是当前版本"));
          return fetchTemplateVersions(templateId);
        })
        .then((items) => {
          if (templateIdRef.current === templateId) setList(items);
        })
        .catch(() => {
          setNote(tr("恢复草稿失败"));
          setRestoreFailed(true);
        })
        .finally(() => setRestoring(false));
    },
    [templateId, tr, restoring],
  );

  if (!templateId) return null;
  return (
    <div
      style={{
        borderTop: `1px solid ${t.border}`,
        marginTop: 6,
        paddingTop: 6,
        fontSize: 11,
        color: t.textSecondary,
      }}
    >
      {loadError ? (
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span>{tr("模板版本加载失败")}</span>
          <antd.Button size="small" loading={loading} disabled={loading} onClick={loadVersions}>
            {tr("重试")}
          </antd.Button>
        </div>
      ) : list === null ? (
        <span>{tr("加载模板版本中…")}</span>
      ) : list.length === 0 ? (
        <span>{tr("暂无模板版本记录")}</span>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
          {list.map((v) => (
            <antd.Tag
              key={v.version}
              color={v.version === boundVersion ? "blue" : undefined}
              aria-disabled={busy || restoring}
              style={{
                marginRight: 0,
                cursor: busy || restoring ? "wait" : "pointer",
                opacity: busy || restoring ? 0.5 : 1,
              }}
              onClick={() => inspectVersion(v.version)}
              onKeyDown={(e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  inspectVersion(v.version);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={tr("查看版本 v{n} 的差异", { n: v.version })}
            >
              {tr("v{n}", { n: v.version })} · {v.status}
            </antd.Tag>
          ))}
        </div>
      )}
      {busy || restoring ? <div style={{ marginTop: 4 }}>{tr("处理中…")}</div> : null}
      {diffError ? (
        <div style={{ marginTop: 4, display: "flex", gap: 6, alignItems: "center" }}>
          <span>{tr("差异加载失败")}</span>
          <antd.Button size="small" onClick={() => inspectVersion(diffRequested)}>
            {tr("重试")}
          </antd.Button>
        </div>
      ) : null}
      {diff ? (
        <div style={{ marginTop: 4 }}>
          {tr("v{from} → v{to}：节点 +{na} −{nr} ~{nc}，边 +{ea} −{er}", {
            from: diff.v,
            to: boundVersion,
            na: (diff.diff.nodes_added ?? []).length,
            nr: (diff.diff.nodes_removed ?? []).length,
            nc: (diff.diff.nodes_changed ?? []).length,
            ea: (diff.diff.edges_added ?? []).length,
            er: (diff.diff.edges_removed ?? []).length,
          })}
        </div>
      ) : null}
      {diff ? (
        <antd.Button
          size="small"
          loading={restoring}
          disabled={restoring}
          onClick={() => restoreDraft(diff.v)}
          style={{ marginTop: 4 }}
        >
          {tr("恢复为草稿")}
        </antd.Button>
      ) : null}
      {note ? (
        <div role="status" aria-live="polite" style={{ marginTop: 4, display: "flex", gap: 6, alignItems: "center" }}>
          <span>{note}</span>
          {restoreFailed ? (
            <antd.Button size="small" onClick={() => diff && restoreDraft(diff.v)}>
              {tr("重试")}
            </antd.Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
