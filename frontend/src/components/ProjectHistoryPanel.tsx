// 项目页右栏「历史」= 项目历史面（快照历史 + 任务转换事件，两个独立数据源）。
//
// 数据源与契约（诚实降级，不造数据）：
// ① 快照历史 = 对象存储里项目 meta 的干预快照（Controller 每次干预前写入
//    history/{unixNano}.json）。列表端点只返回时间戳，内容在单快照端点里
//    原样返回；该存储只覆盖带对象存储元数据的旧代际项目，服务域项目会得到
//    404 “project not found”（路由存在、项目不在该存储），与旧 Controller
//    的纯文本 404（路由缺失）分开呈现。
// ② 任务转换事件 = 服务域项目任务状态事件流（与项目工作流面板同源接口），
//    是服务域项目的真实历史来源；端点缺失（404 → null）时如实标注。
//
// 面板只在右栏选中「历史」tab 时挂载（切走即卸载），打开时才回源两个端点，
// 不参与轮询；快照详情按需单次读取（只读展示，不缓存）。
import type * as ReactNS from "react";
import {
  fetchProjectHistory,
  fetchProjectHistorySnapshot,
  fetchProjectTransitionEvents,
  type ProjectTransitionEvent,
  type WorkflowEvent,
} from "../api";
import { useT } from "../i18n";
import { useThemeColors } from "../theme";
import { fmtTime, statusMeta } from "../workflowboard/helpers";
import { HistoryIcon } from "./icons";
import {
  classifyProjectHistoryError,
  formatHistoryTimestamp,
  formatSnapshotTime,
  isServiceSnapshot,
  orderTransitionEventsNewestFirst,
  snapshotRawJson,
  snapshotRowKey,
  sortHistorySnapshotsNewestFirst,
  summarizeSnapshotMeta,
  type HistorySnapshotRef,
  type ProjectHistoryFailureKind,
} from "../lib/projectHistory";

const host = window.QwenPaw.host;
const React = host.React;
const antd = host.antd;

/** 快照列表状态（列表端点）。 */
type SnapshotListState =
  | { status: "loading" }
  | { status: "ok"; snapshots: HistorySnapshotRef[] }
  | { status: "failure"; kind: ProjectHistoryFailureKind; message: string };

/** 单快照详情状态（按需读取）。 */
type SnapshotDetailState =
  | { status: "idle" }
  | { status: "loading"; timestamp: string }
  | { status: "ok"; timestamp: string; raw: unknown }
  | { status: "failure"; timestamp: string; kind: ProjectHistoryFailureKind; message: string };

/** 任务转换事件状态（与服务域端点同契约：404 → null = 端点未部署）。 */
type TransitionFeedState =
  | { status: "loading" }
  | { status: "ok"; events: ProjectTransitionEvent[] }
  | { status: "unsupported" }
  | { status: "failure"; message: string };

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export interface ProjectHistoryPanelProps {
  /** 当前选中项目；null = 未选中 → 诚实空态。 */
  project: WorkflowEvent | null;
}

export function ProjectHistoryPanel({ project }: ProjectHistoryPanelProps) {
  const t = useThemeColors();
  const tr = useT();
  const projectId = project?.runId ?? "";
  const teamId = project?.team_id;

  const [reloadTick, setReloadTick] = React.useState(0);
  const [listState, setListState] = React.useState<SnapshotListState>({ status: "loading" });
  const [feedState, setFeedState] = React.useState<TransitionFeedState>({ status: "loading" });
  const [detailState, setDetailState] = React.useState<SnapshotDetailState>({ status: "idle" });
  // 详情请求序号：切项目/连点不同快照时丢弃过期响应（不把 A 的详情写进 B）。
  const detailSeq = React.useRef(0);
  // 手动刷新 = 跳过列表读缓存（默认 30s 缓存；刷新按钮必须真的回源）。
  const forceNextRef = React.useRef(false);

  React.useEffect(() => {
    detailSeq.current += 1;
    const force = forceNextRef.current;
    forceNextRef.current = false;
    setDetailState({ status: "idle" });
    if (!projectId) {
      setListState({ status: "loading" });
      setFeedState({ status: "loading" });
      return;
    }
    let cancelled = false;
    setListState({ status: "loading" });
    setFeedState({ status: "loading" });
    void fetchProjectHistory(projectId, teamId, force)
      .then((resp) => {
        if (cancelled) return;
        setListState({ status: "ok", snapshots: sortHistorySnapshotsNewestFirst(resp.snapshots) });
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setListState({
          status: "failure",
          kind: classifyProjectHistoryError(e),
          message: errorText(e),
        });
      });
    void fetchProjectTransitionEvents(projectId, teamId, { limit: 50 })
      .then((resp) => {
        if (cancelled) return;
        if (resp === null) {
          setFeedState({ status: "unsupported" });
        } else {
          setFeedState({ status: "ok", events: orderTransitionEventsNewestFirst(resp.events) });
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setFeedState({ status: "failure", message: errorText(e) });
      });
    return () => {
      cancelled = true;
      // 卸载/切项目/刷新时让在飞的单快照详情响应失效（不写回旧面板）。
      detailSeq.current += 1;
    };
  }, [projectId, teamId, reloadTick]);

  const openSnapshot = React.useCallback(
    (timestamp: string) => {
      const seq = detailSeq.current + 1;
      detailSeq.current = seq;
      setDetailState({ status: "loading", timestamp });
      void fetchProjectHistorySnapshot(projectId, timestamp, teamId)
        .then((raw) => {
          if (detailSeq.current !== seq) return;
          setDetailState({ status: "ok", timestamp, raw });
        })
        .catch((e: unknown) => {
          if (detailSeq.current !== seq) return;
          setDetailState({
            status: "failure",
            timestamp,
            kind: classifyProjectHistoryError(e),
            message: errorText(e),
          });
        });
    },
    [projectId, teamId],
  );

  // 行点击：legacy 走单快照端点；service 快照直接把行内 state 交给详情区
  // （服务域没有单快照 HTTP 面，状态载荷已在列表响应里，不再发请求）。
  const openRow = React.useCallback(
    (s: HistorySnapshotRef) => {
      if (isServiceSnapshot(s)) {
        detailSeq.current += 1;
        setDetailState({ status: "ok", timestamp: snapshotRowKey(s), raw: s.state ?? {} });
        return;
      }
      if (s.timestamp) openSnapshot(s.timestamp);
    },
    [openSnapshot],
  );

  if (!project) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          minHeight: 160,
          padding: 16,
          textAlign: "center",
          gap: 10,
        }}
      >
        <span style={{ display: "inline-flex", opacity: 0.45 }}>
          <HistoryIcon size={26} />
        </span>
        <antd.Typography.Text style={{ fontSize: 12.5, color: t.textSecondary }}>
          {tr("选中左侧项目后，这里显示该项目的快照历史与任务转换事件")}
        </antd.Typography.Text>
      </div>
    );
  }

  const sectionTitle = (label: string): ReactNS.ReactNode => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontWeight: 600,
        fontSize: 12.5,
        color: t.text,
        margin: "0 0 6px",
      }}
    >
      <span>{label}</span>
    </div>
  );
  const hint = (text: string, tone: "secondary" | "warn" | "fail" = "secondary"): ReactNS.ReactNode => (
    <div
      style={{
        fontSize: 11.5,
        lineHeight: 1.65,
        color: tone === "fail" ? t.fail : tone === "warn" ? "#d48806" : t.textSecondary,
      }}
    >
      {text}
    </div>
  );
  const loadingRow = (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 0" }}>
      <antd.Spin size="small" />
      <span style={{ fontSize: 11.5, color: t.textSecondary }}>{tr("加载中…")}</span>
    </div>
  );

  /** 历史端点失败 → 按错误类别给诚实文案（不把「服务域项目无快照」当故障）。 */
  const historyFailureCopy = (
    kind: ProjectHistoryFailureKind,
    message: string,
  ): ReactNS.ReactNode => {
    switch (kind) {
      case "route-missing":
        return hint(
          tr("该控制器未提供项目历史读取端点——快照历史不可用"),
          "warn",
        );
      case "project-not-found":
        return hint(
          tr(
            "该项目不在快照历史存储中——可能是不存在或快照已被清理；服务域项目的快照由服务面读取",
          ),
          "warn",
        );
      case "ambiguous":
        return hint(
          tr("项目 id 跨团队重名——请带上团队信息后重试"),
          "warn",
        );
      default:
        return (
          <div style={{ fontSize: 11.5, lineHeight: 1.65, color: t.fail }}>
            {tr("快照历史加载失败：{e}", { e: message })}
          </div>
        );
    }
  };

  const listBody = (): ReactNS.ReactNode => {
    switch (listState.status) {
      case "loading":
        return loadingRow;
      case "failure":
        return historyFailureCopy(listState.kind, listState.message);
      case "ok":
        if (listState.snapshots.length === 0) {
          return hint(
            tr("暂无快照——项目创建与干预（暂停/恢复/重规划等）写入后会出现在这里"),
          );
        }
        return (
          <div style={{ display: "grid", gap: 4 }}>
            {listState.snapshots.map((s) => {
              const rowKey = snapshotRowKey(s);
              const service = isServiceSnapshot(s);
              // service 快照没有单快照时间戳，行 identity = rowKey；选中态同键。
              const selected =
                detailState.status !== "idle" && detailState.timestamp === rowKey;
              const actor =
                service && (s.actorType || s.actorId)
                  ? (s.actorType ?? "") + (s.actorId ? ":" + s.actorId : "")
                  : "";
              return (
                <button
                  key={rowKey}
                  type="button"
                  onClick={() => openRow(s)}
                  aria-current={selected ? "true" : undefined}
                  title={tr("点击查看快照详情")}
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 8,
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    background: selected ? t.accentBg : t.cardBg,
                    border: `1px solid ${selected ? "var(--app-accent, #FF7F16)" : t.border}`,
                    borderRadius: 6,
                    padding: "5px 8px",
                    color: t.text,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    {formatSnapshotTime(s)}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      color: t.textSecondary,
                      fontFamily: "monospace",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={service ? actor : s.timestamp}
                  >
                    {service ? (s.eventType ?? "") + (actor ? " · " + actor : "") : s.timestamp}
                  </span>
                </button>
              );
            })}
          </div>
        );
      default:
        return null;
    }
  };

  const detailBody = (): ReactNS.ReactNode => {
    switch (detailState.status) {
      case "idle":
        return null;
      case "loading":
        return (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 0" }}>
            <antd.Spin size="small" />
            <span style={{ fontSize: 11.5, color: t.textSecondary }}>
              {tr("加载中…")}
            </span>
          </div>
        );
      case "failure": {
        const copy =
          detailState.kind === "snapshot-gone"
            ? tr("该快照已不存在——可能已被清理")
            : detailState.kind === "route-missing"
              ? tr("该控制器未提供单快照读取端点")
              : detailState.kind === "project-not-found"
                ? tr("项目不在快照历史存储中，无法读取快照")
                : tr("快照详情加载失败：{e}", { e: detailState.message });
        return <div style={{ fontSize: 11.5, lineHeight: 1.65, color: t.fail }}>{copy}</div>;
      }
      case "ok": {
        const summary = summarizeSnapshotMeta(detailState.raw);
        const pretty = snapshotRawJson(detailState.raw);
        const fields: Array<[string, string]> = [
          [tr("状态"), summary.status],
          [tr("计划类型"), summary.planType],
          [tr("团队"), summary.team],
          [tr("更新时间"), summary.updatedAt],
          [tr("操作人"), summary.updatedBy],
          [tr("版本"), summary.version],
          [tr("原因"), summary.pauseReason],
        ];
        const shown = fields.filter(([, v]) => !!v);
        return (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginBottom: 6,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600 }}>
                {tr("快照详情")} · {formatHistoryTimestamp(detailState.timestamp)}
              </span>
              <antd.Tag style={{ marginRight: 0, fontSize: 10, lineHeight: "16px" }}>
                {tr("只读")}
              </antd.Tag>
            </div>
            {summary.title ? (
              <div style={{ fontSize: 12, marginBottom: 6, color: t.text }}>
                {summary.title}
              </div>
            ) : null}
            {shown.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(72px, max-content) minmax(0, 1fr)",
                  gap: "2px 10px",
                  fontSize: 11,
                  marginBottom: 8,
                }}
              >
                {shown.map(([k, v]) => (
                  <React.Fragment key={k}>
                    <span style={{ color: t.textSecondary }}>{k}</span>
                    <span style={{ color: t.text, wordBreak: "break-all" }}>{v}</span>
                  </React.Fragment>
                ))}
              </div>
            ) : hint(tr("该快照没有可显示的摘要字段——下面是原始 JSON"))}
            <details>
              <summary style={{ cursor: "pointer", fontSize: 11.5, color: t.textSecondary }}>
                {tr("原始 JSON（只读）")}
              </summary>
              <pre
                style={{
                  margin: "6px 0 0",
                  padding: 8,
                  maxHeight: 280,
                  overflow: "auto",
                  background: t.cardBg,
                  border: `1px solid ${t.border}`,
                  borderRadius: 6,
                  fontSize: 10.5,
                  lineHeight: 1.5,
                  color: t.text,
                }}
              >
                {pretty.text}
              </pre>
              {pretty.truncated ? hint(tr("（内容过长，已截断显示）")) : null}
            </details>
            <div style={{ marginTop: 6 }}>
              <antd.Button
                size="small"
                onClick={() => {
                  detailSeq.current += 1;
                  setDetailState({ status: "idle" });
                }}
              >
                {tr("关闭")}
              </antd.Button>
            </div>
          </div>
        );
      }
      default:
        return null;
    }
  };

  const feedBody = (): ReactNS.ReactNode => {
    switch (feedState.status) {
      case "loading":
        return loadingRow;
      case "unsupported":
        return hint(tr("转换事件读取端点未部署"), "warn");
      case "failure":
        return (
          <div style={{ fontSize: 11.5, lineHeight: 1.65, color: t.fail }}>
            {tr("事件流加载失败：{e}", { e: feedState.message })}
          </div>
        );
      case "ok":
        if (feedState.events.length === 0) {
          return hint(tr("暂无转换事件——任务状态变化写入后自动出现"));
        }
        return (
          <div style={{ display: "grid", gap: 3 }}>
            {feedState.events.map((ev, i) => {
              const from = statusMeta(ev.from || "");
              const to = statusMeta(ev.to || "");
              return (
                <div
                  key={`${ev.task_id || "n"}-${ev.seq ?? "x"}-${ev.ts}-${i}`}
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 6,
                    flexWrap: "wrap",
                    fontSize: 11,
                    lineHeight: 1.6,
                  }}
                >
                  <span
                    style={{ color: t.textSecondary, whiteSpace: "nowrap" }}
                    title={ev.ts || undefined}
                  >
                    {ev.ts ? fmtTime(Date.parse(ev.ts) || 0) : "—"}
                  </span>
                  <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {ev.action || "?"}
                  </span>
                  <span style={{ color: from.color, whiteSpace: "nowrap" }}>
                    {ev.from || "?"}
                  </span>
                  <span style={{ color: t.textSecondary }}>→</span>
                  <span style={{ color: to.color, whiteSpace: "nowrap" }}>
                    {ev.to || "?"}
                  </span>
                  {ev.task_id ? (
                    <span
                      style={{
                        color: t.textSecondary,
                        fontFamily: "monospace",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: 180,
                      }}
                      title={ev.task_id}
                    >
                      {ev.task_id}
                    </span>
                  ) : null}
                  {ev.actor ? (
                    <span style={{ color: t.textSecondary }}>{ev.actor}</span>
                  ) : null}
                  {ev.note ? (
                    <span
                      style={{
                        color: t.textSecondary,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: 260,
                      }}
                      title={ev.note}
                    >
                      {ev.note}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        );
      default:
        return null;
    }
  };

  const snapshotCount =
    listState.status === "ok" ? listState.snapshots.length : null;
  const feedCount = feedState.status === "ok" ? feedState.events.length : null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 0,
        background: t.bg,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 10px",
          borderBottom: `1px solid ${t.border}`,
          flexShrink: 0,
        }}
      >
        <span style={{ display: "inline-flex", color: t.textSecondary }}>
          <HistoryIcon size={14} />
        </span>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>
          {tr("项目历史")}
        </span>
        <span
          style={{
            fontSize: 11,
            color: t.textSecondary,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            minWidth: 0,
            flex: 1,
          }}
          title={project.title || project.runId}
        >
          {project.title || project.runId}
        </span>
        <antd.Button
          size="small"
          onClick={() => {
            forceNextRef.current = true;
            setReloadTick((n) => n + 1);
          }}
        >
          {tr("刷新")}
        </antd.Button>
      </div>

      <div style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto", padding: "8px 10px 14px" }}>
        {hint(
          tr(
            "数据来源：快照历史 = 对象存储的干预快照（旧代际项目）+ 服务域的 project_history_snapshots（project.created 与状态转换）；任务转换事件 = 服务域任务状态事件流",
          ),
        )}

        <div style={{ marginTop: 10 }}>
          {sectionTitle(
            snapshotCount === null
              ? tr("快照历史")
              : tr("快照历史") + " " + tr("（{n} 条）", { n: snapshotCount }),
          )}
          {listBody()}
          {detailState.status !== "idle" ? (
            <div
              style={{
                marginTop: 8,
                paddingTop: 8,
                borderTop: `1px dashed ${t.border}`,
              }}
            >
              {detailBody()}
            </div>
          ) : null}
        </div>

        <div style={{ marginTop: 14 }}>
          {sectionTitle(
            feedCount === null
              ? tr("转换事件")
              : tr("转换事件") + " " + tr("（{n} 条）", { n: feedCount }),
          )}
          {feedBody()}
        </div>
      </div>
    </div>
  );
}
